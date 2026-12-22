import { NextRequest, NextResponse } from 'next/server'
import { FieldValue, Timestamp } from 'firebase-admin/firestore'
import { getFirebaseAdminDb } from '@/lib/firebase/admin'
import { getCurrentAdminSession } from '@/lib/admin/auth'
import { canAccessAdminSection } from '@/lib/admin/permissions'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
const fail = (message: string, status: number) => NextResponse.json({ error: message }, { status, headers: { 'Cache-Control': 'no-store' } })
const round = (value: number) => Math.round((value + Number.EPSILON) * 100) / 100
const validDate = (value: unknown) => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(new Date(value).getTime())
const serialise = (id: string, d: FirebaseFirestore.DocumentData) => ({ id, reference: d.reference, clientId: d.clientId, clientReference: d.clientReference, organisation: d.organisation, projectId: d.projectId ?? null, projectReference: d.projectReference ?? null, attentionContactId: d.attentionContactId ?? null, attentionToName: d.attentionToName ?? '', attentionToRole: d.attentionToRole ?? '', recipientEmail: d.recipientEmail ?? '', billingEmail: d.billingEmail ?? '', issueDate: d.issueDate ?? '', dueDate: d.dueDate ?? '', currency: d.currency ?? 'UGX', lineItems: d.lineItems ?? [], subtotal: d.subtotal ?? 0, taxAmount: d.taxAmount ?? 0, total: d.total ?? 0, amountPaid: d.amountPaid ?? 0, balance: d.balance ?? d.total ?? 0, status: d.status ?? 'unpaid', notes: d.notes ?? '', createdAt: d.createdAt instanceof Timestamp ? d.createdAt.toDate().toISOString() : null })
const roleRank: Record<string, number> = { accounts: 0, director: 1, management: 2, procurement: 3, project: 4, general: 5 }
export async function GET() {
  const session = await getCurrentAdminSession()
  if (!session) return fail('Authentication required.', 401)
  if (!canAccessAdminSection(session.role, 'invoices')) return fail('You do not have access to invoices.', 403)
  try {
    const snapshot = await getFirebaseAdminDb().collection('invoices').orderBy('createdAt', 'desc').limit(250).get()
    return NextResponse.json({ invoices: snapshot.docs.map(doc => serialise(doc.id, doc.data())) }, { headers: { 'Cache-Control': 'no-store' } })
  } catch { return fail('Invoices could not be loaded.', 500) }
}
export async function POST(request: NextRequest) {
  const session = await getCurrentAdminSession()
  if (!session) return fail('Authentication required.', 401)
  if (!canAccessAdminSection(session.role, 'invoices')) return fail('You do not have access to invoices.', 403)
  if (request.headers.get('origin') !== request.nextUrl.origin) return fail('Invalid request origin.', 403)
  let body: Record<string, unknown>
  try { body = await request.json() as Record<string, unknown> } catch { return fail('A valid request body is required.', 400) }
  const clientId = typeof body.clientId === 'string' ? body.clientId : ''
  if (!clientId || clientId.includes('/') || clientId.length > 128) return fail('Select a client organisation.', 400)
  if (!validDate(body.issueDate) || !validDate(body.dueDate) || String(body.dueDate) < String(body.issueDate)) return fail('Enter valid issue and due dates. The due date cannot precede the issue date.', 400)
  if (!Array.isArray(body.lineItems) || body.lineItems.length < 1 || body.lineItems.length > 30) return fail('Add between 1 and 30 invoice line items.', 400)
  const lineItems: { description: string; quantity: number; unitPrice: number; lineTotal: number }[] = []
  for (const raw of body.lineItems) {
    if (!raw || typeof raw !== 'object') return fail('An invoice line item is invalid.', 400)
    const item = raw as Record<string, unknown>
    const description = typeof item.description === 'string' ? item.description.trim() : ''
    const quantity = Number(item.quantity), unitPrice = Number(item.unitPrice)
    if (!description || description.length > 240 || !Number.isFinite(quantity) || quantity <= 0 || quantity > 100000 || !Number.isFinite(unitPrice) || unitPrice < 0 || unitPrice > 1e12) return fail('Check each invoice description, quantity and unit price.', 400)
    lineItems.push({ description, quantity, unitPrice, lineTotal: round(quantity * unitPrice) })
  }
  const subtotal = round(lineItems.reduce((sum, item) => sum + item.lineTotal, 0))
  const taxAmount = body.taxAmount === '' || body.taxAmount == null ? 0 : Number(body.taxAmount)
  if (!Number.isFinite(taxAmount) || taxAmount < 0 || taxAmount > subtotal) return fail('Enter a valid tax amount.', 400)
  const total = round(subtotal + taxAmount)
  const currency = body.currency === 'USD' ? 'USD' : 'UGX'
  try {
    const db = getFirebaseAdminDb()
    const clientRef = db.collection('clients').doc(clientId)
    const client = await clientRef.get()
    if (!client.exists) return fail('Client organisation not found.', 404)
    const contactsSnapshot = await clientRef.collection('contacts').where('isActive', '==', true).get()
    const contacts = contactsSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })) as (FirebaseFirestore.DocumentData & { id: string })[]
    const selectedId = typeof body.attentionContactId === 'string' ? body.attentionContactId : ''
    const selected = selectedId ? contacts.find(contact => contact.id === selectedId) : [...contacts].sort((a,b) => Number(b.isBillingContact === true)-Number(a.isBillingContact === true) || Number(a.invoicePriority ?? 5)-Number(b.invoicePriority ?? 5) || (roleRank[String(a.contactRole ?? 'general')] ?? 5)-(roleRank[String(b.contactRole ?? 'general')] ?? 5) || Number(b.isPrimaryContact === true)-Number(a.isPrimaryContact === true))[0]
    if (selectedId && !selected) return fail('The selected invoice representative is not an active contact of this organisation.', 400)
    const selectedEmail = selected?.emails?.find((x: {isPrimary?:boolean})=>x.isPrimary)?.value ?? selected?.emails?.[0]?.value ?? ''
    const billingEmail = String(client.get('billingEmail') || client.get('email') || '')
    const recipientEmail = selectedEmail || billingEmail
    if (!recipientEmail) return fail('Add an email address to the selected representative or organisation billing profile.', 400)
    const projectId = typeof body.projectId === 'string' ? body.projectId : ''
    let project: FirebaseFirestore.DocumentData | null = null
    if (projectId) {
      const projectDoc = await db.collection('projects').doc(projectId).get()
      if (!projectDoc.exists || projectDoc.get('clientId') !== clientId) return fail('The selected project does not belong to this organisation.', 400)
      project = projectDoc.data() ?? {}
    }
    const ref = db.collection('invoices').doc()
    const period = String(body.issueDate).slice(2,4) + String(body.issueDate).slice(5,7)
    const counterRef = db.collection('documentCounters').doc('invoice-' + period)
    const activityRef = db.collection('adminActivity').doc()
    let reference = ''
    await db.runTransaction(async transaction => {
      const counter = await transaction.get(counterRef)
      const next = Number(counter.get('value') ?? 0) + 1
      reference = `RSD-INV-${period}-${String(next).padStart(3,'0')}`
      transaction.set(counterRef, { value: next, updatedAt: FieldValue.serverTimestamp() }, { merge: true })
      transaction.create(ref, { reference, clientId, clientReference: client.get('reference') ?? clientId, organisation: client.get('organisation') || client.get('name') || '', billingEmail, billingAddress: client.get('billingAddress') ?? '', attentionContactId: selected?.id ?? null, attentionToName: selected?.name ?? '', attentionToRole: selected?.jobTitle || selected?.contactRole || '', recipientEmail, projectId: projectId || null, projectReference: project?.reference ?? null, issueDate: body.issueDate, dueDate: body.dueDate, currency, lineItems, subtotal, taxAmount: round(taxAmount), total, amountPaid: 0, balance: total, status: 'unpaid', notes: typeof body.notes === 'string' ? body.notes.trim().slice(0,3000) : '', createdAt: FieldValue.serverTimestamp(), updatedAt: FieldValue.serverTimestamp(), createdBy: session.uid })
      transaction.create(activityRef, { type: 'invoice.created', invoiceId: ref.id, invoiceReference: reference, clientId, clientReference: client.get('reference') ?? clientId, attentionContactId: selected?.id ?? null, attentionToName: selected?.name ?? '', actorUid: session.uid, actorEmail: session.email, actorName: session.name, createdAt: FieldValue.serverTimestamp() })
    })
    const saved = await ref.get()
    return NextResponse.json({ invoice: serialise(saved.id, saved.data() ?? {}) }, { status: 201, headers: { 'Cache-Control': 'no-store' } })
  } catch { return fail('Invoice could not be created.', 500) }
}
