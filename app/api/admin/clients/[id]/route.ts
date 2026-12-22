import { NextRequest, NextResponse } from 'next/server'
import { FieldValue, Timestamp } from 'firebase-admin/firestore'
import { getFirebaseAdminDb } from '@/lib/firebase/admin'
import { getCurrentAdminSession } from '@/lib/admin/auth'
import { canAccessAdminSection } from '@/lib/admin/permissions'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
const statuses = ['active', 'onboarding', 'inactive'] as const
function fail(message: string, status: number) { return NextResponse.json({ error: message }, { status, headers: { 'Cache-Control': 'no-store' } }) }
function serialize(id: string, data: FirebaseFirestore.DocumentData) {
  const date = (value: unknown) => value instanceof Timestamp ? value.toDate().toISOString() : null
  return { id, reference: data.reference ?? `RSD-CLI-${id.slice(0, 8).toUpperCase()}`, name: data.name ?? '', organisation: data.organisation ?? '', email: data.email ?? '', telephone: data.telephone ?? '', country: data.country ?? '', website: data.website ?? '', legalName: data.legalName ?? '', organisationType: data.organisationType ?? 'company', registrationNumber: data.registrationNumber ?? '', taxId: data.taxId ?? '', billingEmail: data.billingEmail || data.email || '', billingAddress: data.billingAddress ?? '', notes: data.notes ?? '', status: statuses.includes(data.status) ? data.status : 'active', sourceEnquiryId: data.sourceEnquiryId ?? null, sourceEnquiryReference: data.sourceEnquiryReference ?? null, createdAt: date(data.createdAt), updatedAt: date(data.updatedAt) }
}
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await getCurrentAdminSession()
  if (!session) return fail('Authentication required.', 401)
  if (!canAccessAdminSection(session.role, 'clients')) return fail('You do not have access to clients.', 403)
  const { id } = await params
  if (!id || id.length > 128 || id.includes('/')) return fail('Invalid client reference.', 400)
  try {
    const document = await getFirebaseAdminDb().collection('clients').doc(id).get()
    if (!document.exists) return fail('Client not found.', 404)
    return NextResponse.json({ client: serialize(document.id, document.data() ?? {}) }, { headers: { 'Cache-Control': 'no-store' } })
  } catch { return fail('Client details could not be loaded.', 500) }
}
export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await getCurrentAdminSession()
  if (!session) return fail('Authentication required.', 401)
  if (!canAccessAdminSection(session.role, 'clients')) return fail('You do not have access to clients.', 403)
  if (request.headers.get('origin') !== request.nextUrl.origin) return fail('Invalid request origin.', 403)
  const { id } = await params
  if (!id || id.length > 128 || id.includes('/')) return fail('Invalid client reference.', 400)
  let body: Record<string, unknown>
  try { body = await request.json() as Record<string, unknown> } catch { return fail('A valid request body is required.', 400) }
  const update: Record<string, unknown> = { updatedAt: FieldValue.serverTimestamp(), updatedBy: session.uid }
  for (const key of ['name', 'organisation', 'email', 'telephone', 'country', 'website', 'legalName', 'organisationType', 'registrationNumber', 'taxId', 'billingEmail', 'billingAddress', 'notes'] as const) {
    if (body[key] !== undefined) {
      if (typeof body[key] !== 'string') return fail(`Invalid ${key} value.`, 400)
      const limits = { name: 120, organisation: 160, email: 254, telephone: 40, country: 80, website: 2048, legalName: 180, organisationType: 60, registrationNumber: 100, taxId: 100, billingEmail: 254, billingAddress: 1000, notes: 5000 }
      const value = body[key].trim()
      if (value.length > limits[key] || (key === 'name' && value.length < 2)) return fail(`Check the ${key} field.`, 400)
      update[key] = key === 'email' ? value.toLowerCase() : value
    }
  }
  if (body.status !== undefined) {
    if (typeof body.status !== 'string' || !statuses.includes(body.status as typeof statuses[number])) return fail('Choose a valid client status.', 400)
    update.status = body.status
  }
  if (typeof update.email === 'string' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(update.email)) return fail('Enter a valid email address.', 400)
  try {
    const db = getFirebaseAdminDb()
    const ref = db.collection('clients').doc(id)
    const current = await ref.get()
    if (!current.exists) return fail('Client not found.', 404)
    if (typeof update.email === 'string' && update.email !== current.get('email')) {
      const duplicate = await db.collection('clients').where('email', '==', update.email).limit(2).get()
      if (duplicate.docs.some((item) => item.id !== id)) return fail('Another client already uses this email address.', 409)
    }
    const activityRef = db.collection('adminActivity').doc()
    await db.runTransaction(async (transaction) => {
      const current = await transaction.get(ref)
      if (!current.exists) throw new Error('CLIENT_NOT_FOUND')
      transaction.update(ref, update as FirebaseFirestore.UpdateData<FirebaseFirestore.DocumentData>)
      transaction.create(activityRef, { type: 'client.updated', clientId: id, clientReference: current.get('reference') ?? id, changedFields: Object.keys(update).filter((key) => key !== 'updatedAt' && key !== 'updatedBy'), actorUid: session.uid, actorEmail: session.email, actorName: session.name, createdAt: FieldValue.serverTimestamp() })
    })
    const saved = await ref.get()
    return NextResponse.json({ client: serialize(saved.id, saved.data() ?? {}) }, { headers: { 'Cache-Control': 'no-store' } })
  } catch { return fail('Client changes could not be saved.', 500) }
}
