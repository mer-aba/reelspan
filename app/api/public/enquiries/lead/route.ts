import { NextRequest, NextResponse } from 'next/server'
import { FieldValue } from 'firebase-admin/firestore'
import { getFirebaseAdminDb } from '@/lib/firebase/admin'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

function fail(message: string, status: number) {
  return NextResponse.json({ error: message }, { status, headers: { 'Cache-Control': 'no-store' } })
}

/**
 * Called after the public form has created its enquiry document. The server
 * re-reads that document and derives every lead field from trusted Firestore
 * data; the browser cannot submit arbitrary lead details.
 */
export async function POST(request: NextRequest) {
  if (request.headers.get('origin') !== request.nextUrl.origin) return fail('Invalid request origin.', 403)

  let body: { enquiryId?: unknown }
  try { body = await request.json() as { enquiryId?: unknown } } catch { return fail('A valid request body is required.', 400) }
  if (typeof body.enquiryId !== 'string' || body.enquiryId.length < 8 || body.enquiryId.length > 128 || body.enquiryId.includes('/')) {
    return fail('Invalid enquiry reference.', 400)
  }

  const enquiryId = body.enquiryId

  try {
    const db = getFirebaseAdminDb()
    const enquiryRef = db.collection('enquiries').doc(enquiryId)
    const leadRef = db.collection('leads').doc()
    const activityRef = db.collection('adminActivity').doc()

    const result = await db.runTransaction(async (transaction) => {
      const enquirySnapshot = await transaction.get(enquiryRef)
      if (!enquirySnapshot.exists) throw new Error('ENQUIRY_NOT_FOUND')
      const enquiry = enquirySnapshot.data() ?? {}
      if (enquiry.source !== 'website' || !['contact', 'project'].includes(enquiry.type) || typeof enquiry.email !== 'string') {
        throw new Error('INVALID_ENQUIRY')
      }
      if (typeof enquiry.leadId === 'string') {
        return { leadId: enquiry.leadId, reference: typeof enquiry.leadReference === 'string' ? enquiry.leadReference : '' }
      }

      const email = enquiry.email.trim().toLowerCase()
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error('INVALID_EMAIL')
      const matches = await transaction.get(db.collection('leads').where('primaryEmail', '==', email).limit(1))
      const existing = matches.docs[0]

      if (existing) {
        const currentIds = Array.isArray(existing.get('sourceEnquiryIds')) ? existing.get('sourceEnquiryIds') as string[] : []
        const sourceEnquiryIds = currentIds.includes(enquiryId) ? currentIds : [...currentIds, enquiryId]
        transaction.update(existing.ref, {
          sourceEnquiryIds,
          updatedAt: FieldValue.serverTimestamp(),
          lastEnquiryAt: FieldValue.serverTimestamp(),
        })
        transaction.update(enquiryRef, {
          leadId: existing.id,
          leadReference: existing.get('reference') ?? `RSD-LEAD-${existing.id.slice(0, 8).toUpperCase()}`,
          updatedAt: FieldValue.serverTimestamp(),
        })
        transaction.create(activityRef, {
          type: 'lead.repeat_enquiry_received',
          leadId: existing.id,
          leadReference: existing.get('reference') ?? existing.id,
          enquiryId: enquiryId,
          actorType: 'system',
          createdAt: FieldValue.serverTimestamp(),
        })
        return { leadId: existing.id, reference: existing.get('reference') ?? '' }
      }

      const reference = `RSD-LEAD-${leadRef.id.slice(0, 8).toUpperCase()}`
      const lead = {
        reference,
        name: typeof enquiry.name === 'string' ? enquiry.name : 'Unnamed contact',
        organisation: typeof enquiry.organisation === 'string' ? enquiry.organisation : '',
        primaryEmail: email,
        telephone: typeof enquiry.telephone === 'string' ? enquiry.telephone : '',
        country: typeof enquiry.country === 'string' ? enquiry.country : '',
        source: 'website',
        sourceType: enquiry.type,
        sourceEnquiryIds: [enquiryId],
        service: typeof enquiry.service === 'string' ? enquiry.service : '',
        topic: typeof enquiry.topic === 'string' ? enquiry.topic : '',
        message: typeof enquiry.message === 'string' ? enquiry.message : typeof enquiry.description === 'string' ? enquiry.description : '',
        objective: typeof enquiry.objective === 'string' ? enquiry.objective : '',
        budget: typeof enquiry.budget === 'string' ? enquiry.budget : '',
        timeline: typeof enquiry.timeline === 'string' ? enquiry.timeline : '',
        stage: 'new',
        status: 'open',
        estimatedValue: null,
        ownerUid: null,
        nextFollowUpAt: null,
        lostReason: '',
        clientId: null,
        clientReference: null,
        createdAt: FieldValue.serverTimestamp(),
        updatedAt: FieldValue.serverTimestamp(),
        lastEnquiryAt: FieldValue.serverTimestamp(),
      }
      transaction.create(leadRef, lead)
      transaction.update(enquiryRef, { leadId: leadRef.id, leadReference: reference, updatedAt: FieldValue.serverTimestamp() })
      transaction.create(activityRef, {
        type: 'lead.created_from_enquiry',
        leadId: leadRef.id,
        leadReference: reference,
        enquiryId: enquiryId,
        actorType: 'system',
        createdAt: FieldValue.serverTimestamp(),
      })
      return { leadId: leadRef.id, reference }
    })

    return NextResponse.json({ ok: true, ...result }, { headers: { 'Cache-Control': 'no-store' } })
  } catch (error) {
    const message = error instanceof Error ? error.message : ''
    if (message === 'ENQUIRY_NOT_FOUND') return fail('The enquiry could not be found.', 404)
    if (message === 'INVALID_ENQUIRY' || message === 'INVALID_EMAIL') return fail('The enquiry is not eligible for lead creation.', 400)
    return fail('The enquiry was saved, but lead creation could not be completed.', 500)
  }
}
