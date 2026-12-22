import { NextRequest, NextResponse } from 'next/server'
import { FieldValue, Timestamp, type DocumentData } from 'firebase-admin/firestore'
import { getFirebaseAdminDb } from '@/lib/firebase/admin'
import { getCurrentAdminSession } from '@/lib/admin/auth'
import { canAccessAdminSection } from '@/lib/admin/permissions'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const statuses = ['active', 'onboarding', 'inactive'] as const
function fail(message: string, status: number) {
  return NextResponse.json({ error: message }, { status, headers: { 'Cache-Control': 'no-store' } })
}
function serialize(id: string, data: DocumentData) {
  const date = (value: unknown) => value instanceof Timestamp ? value.toDate().toISOString() : null
  return {
    id,
    reference: typeof data.reference === 'string' ? data.reference : `RSD-CLI-${id.slice(0, 8).toUpperCase()}`,
    name: typeof data.name === 'string' ? data.name : '',
    organisation: typeof data.organisation === 'string' ? data.organisation : '',
    email: typeof data.email === 'string' ? data.email : '',
    telephone: typeof data.telephone === 'string' ? data.telephone : '',
    country: typeof data.country === 'string' ? data.country : '',
    website: typeof data.website === 'string' ? data.website : '',
    notes: typeof data.notes === 'string' ? data.notes : '',
    status: statuses.includes(data.status) ? data.status : 'active',
    sourceEnquiryId: typeof data.sourceEnquiryId === 'string' ? data.sourceEnquiryId : null,
    sourceEnquiryReference: typeof data.sourceEnquiryReference === 'string' ? data.sourceEnquiryReference : null,
    createdAt: date(data.createdAt),
    updatedAt: date(data.updatedAt),
  }
}

export async function GET() {
  const session = await getCurrentAdminSession()
  if (!session) return fail('Authentication required.', 401)
  if (!canAccessAdminSection(session.role, 'clients')) return fail('You do not have access to clients.', 403)
  try {
    const snapshot = await getFirebaseAdminDb().collection('clients').orderBy('createdAt', 'desc').limit(250).get()
    return NextResponse.json({ clients: snapshot.docs.map((item) => serialize(item.id, item.data())) }, { headers: { 'Cache-Control': 'no-store' } })
  } catch {
    return fail('Client records could not be loaded. Check the server Firebase configuration.', 500)
  }
}

export async function POST(request: NextRequest) {
  const session = await getCurrentAdminSession()
  if (!session) return fail('Authentication required.', 401)
  if (!canAccessAdminSection(session.role, 'clients')) return fail('You do not have access to clients.', 403)
  if (request.headers.get('origin') !== request.nextUrl.origin) return fail('Invalid request origin.', 403)
  let body: Record<string, unknown>
  try { body = await request.json() as Record<string, unknown> } catch { return fail('A valid request body is required.', 400) }
  const name = typeof body.name === 'string' ? body.name.trim() : ''
  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : ''
  if (name.length < 2 || name.length > 120) return fail('Enter a client contact name between 2 and 120 characters.', 400)
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return fail('Enter a valid client email address.', 400)
  const fields = {
    name,
    email,
    organisation: typeof body.organisation === 'string' ? body.organisation.trim().slice(0, 160) : '',
    telephone: typeof body.telephone === 'string' ? body.telephone.trim().slice(0, 40) : '',
    country: typeof body.country === 'string' ? body.country.trim().slice(0, 80) : '',
    website: typeof body.website === 'string' ? body.website.trim().slice(0, 2048) : '',
    legalName: typeof body.legalName === 'string' ? body.legalName.trim().slice(0, 180) : '',
    organisationType: typeof body.organisationType === 'string' ? body.organisationType.trim().slice(0, 60) : 'company',
    registrationNumber: typeof body.registrationNumber === 'string' ? body.registrationNumber.trim().slice(0, 100) : '',
    taxId: typeof body.taxId === 'string' ? body.taxId.trim().slice(0, 100) : '',
    billingEmail: typeof body.billingEmail === 'string' && body.billingEmail.trim() ? body.billingEmail.trim().toLowerCase().slice(0, 254) : email,
    billingAddress: typeof body.billingAddress === 'string' ? body.billingAddress.trim().slice(0, 1000) : '',
    notes: typeof body.notes === 'string' ? body.notes.trim().slice(0, 5000) : '',
  }
  try {
    const db = getFirebaseAdminDb()
    if (fields.billingEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(fields.billingEmail)) return fail('Enter a valid billing email address.', 400)
    const ref = db.collection('clients').doc()
    const contactRef = ref.collection('contacts').doc()
    const client = { ...fields, reference: `RSD-CLI-${ref.id.slice(0, 8).toUpperCase()}`, status: 'active', source: 'manual', createdAt: FieldValue.serverTimestamp(), updatedAt: FieldValue.serverTimestamp(), createdBy: session.uid }
    const activityRef = db.collection('adminActivity').doc()
    await db.runTransaction(async (transaction) => {
      const existing = await transaction.get(db.collection('clients').where('email', '==', email).limit(1))
      if (!existing.empty) throw new Error('DUPLICATE_CLIENT')
      transaction.create(ref, client)
      transaction.create(contactRef, { name, jobTitle: typeof body.jobTitle === 'string' ? body.jobTitle.trim().slice(0, 120) : '', department: typeof body.department === 'string' ? body.department.trim().slice(0, 120) : '', contactRole: typeof body.contactRole === 'string' ? body.contactRole : 'general', emails: [{ id: 'email-primary', label: 'Work', value: email, isPrimary: true }], phones: fields.telephone ? [{ id: 'phone-primary', label: 'Mobile', value: fields.telephone, isPrimary: true, whatsapp: body.whatsapp === true }] : [], preferredChannel: body.preferredChannel === 'phone' || body.preferredChannel === 'whatsapp' ? body.preferredChannel : 'email', isPrimaryContact: true, isBillingContact: body.isBillingContact === true, invoicePriority: Number.isInteger(body.invoicePriority) ? Math.min(10, Math.max(1, Number(body.invoicePriority))) : 5, isActive: true, notes: '', createdAt: FieldValue.serverTimestamp(), updatedAt: FieldValue.serverTimestamp(), createdBy: session.uid, updatedBy: session.uid })
      transaction.create(activityRef, { type: 'client.created', clientId: ref.id, clientReference: client.reference, actorUid: session.uid, actorEmail: session.email, actorName: session.name, createdAt: FieldValue.serverTimestamp() })
    })
    return NextResponse.json({ client: serialize(ref.id, { ...client, createdAt: null, updatedAt: null }) }, { status: 201, headers: { 'Cache-Control': 'no-store' } })
  } catch (error) {
    if (error instanceof Error && error.message === 'DUPLICATE_CLIENT') return fail('A client with this email address already exists.', 409)
    return fail('The client record could not be created.', 500)
  }
}
