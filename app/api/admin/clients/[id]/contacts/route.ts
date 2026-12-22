import { NextRequest, NextResponse } from 'next/server'
import { FieldValue, Timestamp } from 'firebase-admin/firestore'
import { getFirebaseAdminDb } from '@/lib/firebase/admin'
import { getCurrentAdminSession } from '@/lib/admin/auth'
import { canAccessAdminSection } from '@/lib/admin/permissions'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
type Method = { id: string; label: string; value: string; isPrimary: boolean; whatsapp?: boolean }
const fail = (message: string, status: number) => NextResponse.json({ error: message }, { status, headers: { 'Cache-Control': 'no-store' } })
function validMethods(value: unknown, kind: 'email' | 'phone'): value is Method[] {
  if (!Array.isArray(value) || value.length > 10) return false
  return value.every((item) => item && typeof item.id === 'string' && typeof item.label === 'string' && item.label.length <= 40 && typeof item.value === 'string' && item.value.length <= (kind === 'email' ? 254 : 40) && typeof item.isPrimary === 'boolean' && (kind === 'phone' || !('whatsapp' in item)))
}
function serialise(id: string, data: FirebaseFirestore.DocumentData) {
  const date = (v: unknown) => v instanceof Timestamp ? v.toDate().toISOString() : null
  return { id, name: data.name ?? '', jobTitle: data.jobTitle ?? '', department: data.department ?? '', emails: data.emails ?? [], phones: data.phones ?? [], preferredChannel: data.preferredChannel ?? 'email', contactRole: data.contactRole ?? 'general', isBillingContact: data.isBillingContact === true, invoicePriority: Number.isInteger(data.invoicePriority) ? data.invoicePriority : 5, notes: data.notes ?? '', isPrimaryContact: data.isPrimaryContact === true, isActive: data.isActive !== false, createdAt: date(data.createdAt), updatedAt: date(data.updatedAt) }
}
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await getCurrentAdminSession()
  if (!session) return fail('Authentication required.', 401)
  if (!canAccessAdminSection(session.role, 'clients')) return fail('You do not have access to clients.', 403)
  const { id } = await params
  try {
    const db = getFirebaseAdminDb()
    const client = await db.collection('clients').doc(id).get()
    if (!client.exists) return fail('Client not found.', 404)
    const snapshot = await db.collection('clients').doc(id).collection('contacts').orderBy('createdAt', 'asc').limit(100).get()
    return NextResponse.json({ contacts: snapshot.docs.map((doc) => serialise(doc.id, doc.data())) }, { headers: { 'Cache-Control': 'no-store' } })
  } catch { return fail('Client contacts could not be loaded.', 500) }
}
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await getCurrentAdminSession()
  if (!session) return fail('Authentication required.', 401)
  if (!canAccessAdminSection(session.role, 'clients')) return fail('You do not have access to clients.', 403)
  if (request.headers.get('origin') !== request.nextUrl.origin) return fail('Invalid request origin.', 403)
  const { id } = await params
  let body: Record<string, unknown>
  try { body = await request.json() as Record<string, unknown> } catch { return fail('A valid request body is required.', 400) }
  const name = typeof body.name === 'string' ? body.name.trim() : ''
  if (name.length < 2 || name.length > 120) return fail('Enter a contact name between 2 and 120 characters.', 400)
  if (!validMethods(body.emails, 'email') || !validMethods(body.phones, 'phone')) return fail('Check the contact email and phone entries.', 400)
  const emails = body.emails.map((item) => ({ ...item, value: item.value.trim().toLowerCase() }))
  const phones = body.phones.map((item) => ({ ...item, value: item.value.trim() }))
  if (emails.some((item) => !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(item.value))) return fail('Enter valid email addresses.', 400)
  if (emails.filter((item) => item.isPrimary).length > 1 || phones.filter((item) => item.isPrimary).length > 1) return fail('Choose no more than one primary value per contact method.', 400)
  const preferredChannel = body.preferredChannel === 'phone' || body.preferredChannel === 'whatsapp' ? body.preferredChannel : 'email'
  try {
    const db = getFirebaseAdminDb()
    const clientRef = db.collection('clients').doc(id)
    const contactRef = clientRef.collection('contacts').doc()
    const activityRef = db.collection('adminActivity').doc()
    await db.runTransaction(async (transaction) => {
      const client = await transaction.get(clientRef)
      if (!client.exists) throw new Error('CLIENT_NOT_FOUND')
      const existingContacts = await transaction.get(clientRef.collection('contacts'))
      const makePrimary = body.isPrimaryContact === true || existingContacts.empty
      if (makePrimary) existingContacts.docs.forEach((document) => transaction.update(document.ref, { isPrimaryContact: false, updatedAt: FieldValue.serverTimestamp(), updatedBy: session.uid }))
      const primaryEmail = emails.find((item) => item.isPrimary) ?? emails[0]
      const primaryPhone = phones.find((item) => item.isPrimary) ?? phones[0]
      transaction.create(contactRef, {
        name,
        jobTitle: typeof body.jobTitle === 'string' ? body.jobTitle.trim().slice(0, 120) : '',
        department: typeof body.department === 'string' ? body.department.trim().slice(0, 120) : '',
        emails, phones, preferredChannel,
        contactRole: typeof body.contactRole === 'string' && ['director','management','accounts','procurement','project','general'].includes(body.contactRole) ? body.contactRole : 'general',
        isBillingContact: body.isBillingContact === true,
        invoicePriority: Number.isInteger(body.invoicePriority) ? Math.min(10, Math.max(1, Number(body.invoicePriority))) : 5,
        notes: typeof body.notes === 'string' ? body.notes.trim().slice(0, 3000) : '',
        isPrimaryContact: makePrimary,
        isActive: true,
        createdAt: FieldValue.serverTimestamp(), updatedAt: FieldValue.serverTimestamp(), createdBy: session.uid, updatedBy: session.uid,
      })
      if (makePrimary) transaction.update(clientRef, { name, email: primaryEmail?.value ?? client.get('email') ?? '', telephone: primaryPhone?.value ?? client.get('telephone') ?? '', updatedAt: FieldValue.serverTimestamp(), updatedBy: session.uid })
      transaction.create(activityRef, { type: 'client.contact_created', clientId: id, clientReference: client.get('reference') ?? id, contactId: contactRef.id, contactName: name, actorUid: session.uid, actorEmail: session.email, actorName: session.name, createdAt: FieldValue.serverTimestamp() })
    })
    const saved = await contactRef.get()
    return NextResponse.json({ contact: serialise(saved.id, saved.data() ?? {}) }, { status: 201, headers: { 'Cache-Control': 'no-store' } })
  } catch (error) {
    if (error instanceof Error && error.message === 'CLIENT_NOT_FOUND') return fail('Client not found.', 404)
    return fail('The contact could not be saved.', 500)
  }
}
