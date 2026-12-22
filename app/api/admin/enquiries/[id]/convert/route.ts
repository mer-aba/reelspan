import { NextRequest, NextResponse } from 'next/server'
import { FieldValue } from 'firebase-admin/firestore'
import { getFirebaseAdminDb } from '@/lib/firebase/admin'
import { getCurrentAdminSession } from '@/lib/admin/auth'
import { canAccessAdminSection } from '@/lib/admin/permissions'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
function fail(message: string, status: number) { return NextResponse.json({ error: message }, { status, headers: { 'Cache-Control': 'no-store' } }) }

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await getCurrentAdminSession()
  if (!session) return fail('Authentication required.', 401)
  if (!canAccessAdminSection(session.role, 'enquiries') || !canAccessAdminSection(session.role, 'clients')) return fail('You do not have permission to convert enquiries into clients.', 403)
  if (request.headers.get('origin') !== request.nextUrl.origin) return fail('Invalid request origin.', 403)
  const { id } = await params
  if (!id || id.length > 128 || id.includes('/')) return fail('Invalid enquiry reference.', 400)

  try {
    const db = getFirebaseAdminDb()
    const enquiryRef = db.collection('enquiries').doc(id)
    const clientRef = db.collection('clients').doc()
    const activityRef = db.collection('adminActivity').doc()
    const result = await db.runTransaction(async (transaction) => {
      const enquirySnapshot = await transaction.get(enquiryRef)
      if (!enquirySnapshot.exists) throw new Error('ENQUIRY_NOT_FOUND')
      const enquiry = enquirySnapshot.data() ?? {}
      if (typeof enquiry.clientId === 'string') return { id: enquiry.clientId, reference: enquiry.clientReference ?? '' }
      const email = typeof enquiry.email === 'string' ? enquiry.email.trim().toLowerCase() : ''
      if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error('INVALID_ENQUIRY_EMAIL')
      const duplicateQuery = db.collection('clients').where('email', '==', email).limit(1)
      const duplicate = await transaction.get(duplicateQuery)
      if (!duplicate.empty) throw new Error('CLIENT_ALREADY_EXISTS')
      const reference = `RSD-CLI-${clientRef.id.slice(0, 8).toUpperCase()}`
      transaction.create(clientRef, {
        reference,
        name: typeof enquiry.name === 'string' ? enquiry.name : 'Unnamed contact',
        organisation: typeof enquiry.organisation === 'string' ? enquiry.organisation : '',
        email,
        telephone: typeof enquiry.telephone === 'string' ? enquiry.telephone : '',
        country: typeof enquiry.country === 'string' ? enquiry.country : '',
        website: typeof enquiry.website === 'string' ? enquiry.website : '',
        notes: '',
        status: 'onboarding',
        source: 'enquiry',
        sourceEnquiryId: id,
        sourceEnquiryReference: typeof enquiry.reference === 'string' ? enquiry.reference : `RSD-ENQ-${id.slice(0, 8).toUpperCase()}`,
        createdAt: FieldValue.serverTimestamp(),
        updatedAt: FieldValue.serverTimestamp(),
        createdBy: session.uid,
      })
      transaction.update(enquiryRef, { status: 'converted', clientId: clientRef.id, clientReference: reference, updatedAt: FieldValue.serverTimestamp(), updatedBy: session.uid })
      transaction.create(activityRef, { type: 'enquiry.converted_to_client', recordId: id, recordReference: enquiry.reference ?? id, clientId: clientRef.id, clientReference: reference, actorUid: session.uid, actorEmail: session.email, actorName: session.name, createdAt: FieldValue.serverTimestamp() })
      return { id: clientRef.id, reference }
    })
    return NextResponse.json({ clientId: result.id, reference: result.reference, alreadyConverted: Boolean(result.id && result.reference && result.id !== clientRef.id) }, { headers: { 'Cache-Control': 'no-store' } })
  } catch (error) {
    const message = error instanceof Error ? error.message : ''
    if (message === 'ENQUIRY_NOT_FOUND') return fail('This enquiry no longer exists.', 404)
    if (message === 'INVALID_ENQUIRY_EMAIL') return fail('The enquiry does not contain a valid email address. Add or correct the contact email before converting it.', 400)
    if (message === 'CLIENT_ALREADY_EXISTS') return fail('A client with this email already exists. Open the existing client record instead of creating a duplicate.', 409)
    return fail('The enquiry could not be converted into a client.', 500)
  }
}
