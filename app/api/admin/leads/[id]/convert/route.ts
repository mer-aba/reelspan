import { NextRequest, NextResponse } from 'next/server'
import { FieldValue } from 'firebase-admin/firestore'
import { getFirebaseAdminDb } from '@/lib/firebase/admin'
import { getCurrentAdminSession } from '@/lib/admin/auth'
import { canAccessAdminSection } from '@/lib/admin/permissions'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
const fail = (message: string, status: number) => NextResponse.json({ error: message }, { status, headers: { 'Cache-Control': 'no-store' } })

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await getCurrentAdminSession()
  if (!session) return fail('Authentication required.', 401)
  if (!canAccessAdminSection(session.role, 'leads') || !canAccessAdminSection(session.role, 'clients')) return fail('You do not have permission to convert leads into clients.', 403)
  if (request.headers.get('origin') !== request.nextUrl.origin) return fail('Invalid request origin.', 403)
  const { id } = await params
  if (!id || id.length > 128 || id.includes('/')) return fail('Invalid lead reference.', 400)

  try {
    const db = getFirebaseAdminDb()
    const leadRef = db.collection('leads').doc(id)
    const clientRef = db.collection('clients').doc()
    const contactRef = clientRef.collection('contacts').doc()
    const activityRef = db.collection('adminActivity').doc()

    const result = await db.runTransaction(async (transaction) => {
      const leadSnapshot = await transaction.get(leadRef)
      if (!leadSnapshot.exists) throw new Error('LEAD_NOT_FOUND')
      const lead = leadSnapshot.data() ?? {}
      if (lead.mergedInto || lead.mergeStatus === 'merging') throw new Error('LEAD_MERGED')
      if (typeof lead.clientId === 'string') return { clientId: lead.clientId, reference: lead.clientReference ?? '', alreadyConverted: true }
      if (lead.stage !== 'won') throw new Error('LEAD_NOT_WON')
      const email = typeof lead.primaryEmail === 'string' ? lead.primaryEmail.trim().toLowerCase() : ''
      if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error('INVALID_EMAIL')
      const duplicate = await transaction.get(db.collection('clients').where('email', '==', email).limit(1))
      if (!duplicate.empty) throw new Error('CLIENT_ALREADY_EXISTS')

      const reference = `RSD-CLI-${clientRef.id.slice(0, 8).toUpperCase()}`
      const name = typeof lead.name === 'string' && lead.name.trim() ? lead.name.trim() : 'Primary contact'
      const telephone = typeof lead.telephone === 'string' ? lead.telephone : ''
      transaction.create(clientRef, {
        reference, name, organisation: typeof lead.organisation === 'string' ? lead.organisation : '',
        email, telephone, country: typeof lead.country === 'string' ? lead.country : '',
        website: '', notes: '', status: 'onboarding', source: 'lead',
        sourceLeadId: id, sourceLeadReference: lead.reference ?? id,
        createdAt: FieldValue.serverTimestamp(), updatedAt: FieldValue.serverTimestamp(), createdBy: session.uid,
      })
      transaction.create(contactRef, {
        name, jobTitle: '', department: '', emails: [{ id: 'email-1', label: 'Primary', value: email, isPrimary: true }],
        phones: telephone ? [{ id: 'phone-1', label: 'Primary', value: telephone, isPrimary: true }] : [],
        preferredChannel: 'email', notes: '', isPrimaryContact: true, isActive: true,
        createdAt: FieldValue.serverTimestamp(), updatedAt: FieldValue.serverTimestamp(), createdBy: session.uid, updatedBy: session.uid,
      })
      transaction.update(leadRef, { clientId: clientRef.id, clientReference: reference, convertedAt: FieldValue.serverTimestamp(), convertedBy: session.uid, updatedAt: FieldValue.serverTimestamp() })

      const enquiryIds = Array.isArray(lead.sourceEnquiryIds) ? lead.sourceEnquiryIds.filter((value: unknown): value is string => typeof value === 'string' && value.length <= 128 && !value.includes('/')).slice(0, 50) : []
      for (const enquiryId of enquiryIds) {
        transaction.update(db.collection('enquiries').doc(enquiryId), { clientId: clientRef.id, clientReference: reference, leadId: id, leadReference: lead.reference ?? id, status: 'converted', updatedAt: FieldValue.serverTimestamp(), updatedBy: session.uid })
      }
      transaction.create(activityRef, { type: 'lead.converted_to_client', leadId: id, leadReference: lead.reference ?? id, clientId: clientRef.id, clientReference: reference, actorUid: session.uid, actorEmail: session.email, actorName: session.name, createdAt: FieldValue.serverTimestamp() })
      return { clientId: clientRef.id, reference, alreadyConverted: false }
    })
    return NextResponse.json(result, { headers: { 'Cache-Control': 'no-store' } })
  } catch (error) {
    const message = error instanceof Error ? error.message : ''
    if (message === 'LEAD_NOT_FOUND') return fail('Lead not found.', 404)
    if (message === 'LEAD_MERGED') return fail('This lead was merged. Open the surviving lead record.', 410)
    if (message === 'LEAD_NOT_WON') return fail('Move this lead to Won before converting it into a client.', 409)
    if (message === 'INVALID_EMAIL') return fail('Add a valid primary email before converting this lead.', 400)
    if (message === 'CLIENT_ALREADY_EXISTS') return fail('A client with this email already exists. Review the existing client before proceeding.', 409)
    return fail('The lead could not be converted into a client.', 500)
  }
}
