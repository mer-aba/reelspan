import { NextRequest, NextResponse } from 'next/server'
import { FieldValue, Timestamp } from 'firebase-admin/firestore'
import { getFirebaseAdminDb } from '@/lib/firebase/admin'
import { getCurrentAdminSession } from '@/lib/admin/auth'
import { canAccessAdminSection } from '@/lib/admin/permissions'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
const fail = (message: string, status: number) => NextResponse.json({ error: message }, { status, headers: { 'Cache-Control': 'no-store' } })
const states = ['planning', 'in_progress', 'on_hold', 'review', 'completed', 'cancelled'] as const
const date = (value: unknown) => value instanceof Timestamp ? value.toDate().toISOString() : null
function serialise(id: string, data: FirebaseFirestore.DocumentData) {
  return { id, reference: data.reference ?? id, clientId: data.clientId ?? '', clientReference: data.clientReference ?? '', organisation: data.organisation ?? '', name: data.name ?? '', description: data.description ?? '', status: states.includes(data.status) ? data.status : 'planning', priority: data.priority ?? 'normal', managerUid: data.managerUid ?? '', contactId: data.contactId ?? '', startDate: data.startDate ?? '', targetDate: data.targetDate ?? '', budgetAmount: data.budgetAmount ?? null, currency: data.currency ?? 'UGX', createdAt: date(data.createdAt), updatedAt: date(data.updatedAt) }
}
export async function GET() {
  const session = await getCurrentAdminSession()
  if (!session) return fail('Authentication required.', 401)
  if (!canAccessAdminSection(session.role, 'projects')) return fail('You do not have access to projects.', 403)
  try {
    const snapshot = await getFirebaseAdminDb().collection('projects').orderBy('createdAt', 'desc').limit(250).get()
    return NextResponse.json({ projects: snapshot.docs.map((doc) => serialise(doc.id, doc.data())) }, { headers: { 'Cache-Control': 'no-store' } })
  } catch { return fail('Projects could not be loaded.', 500) }
}
export async function POST(request: NextRequest) {
  const session = await getCurrentAdminSession()
  if (!session) return fail('Authentication required.', 401)
  if (!canAccessAdminSection(session.role, 'projects')) return fail('You do not have access to projects.', 403)
  if (request.headers.get('origin') !== request.nextUrl.origin) return fail('Invalid request origin.', 403)
  let body: Record<string, unknown>
  try { body = await request.json() as Record<string, unknown> } catch { return fail('A valid request body is required.', 400) }
  const clientId = typeof body.clientId === 'string' ? body.clientId : ''
  const name = typeof body.name === 'string' ? body.name.trim() : ''
  if (!clientId || clientId.includes('/') || clientId.length > 128) return fail('Select a client organisation.', 400)
  if (name.length < 3 || name.length > 160) return fail('Enter a project name between 3 and 160 characters.', 400)
  const status = typeof body.status === 'string' && states.includes(body.status as typeof states[number]) ? body.status : 'planning'
  const currency = body.currency === 'USD' ? 'USD' : 'UGX'
  const amount = body.budgetAmount === '' || body.budgetAmount == null ? null : Number(body.budgetAmount)
  if (body.managerUid !== undefined && !canAccessAdminSection(session.role, 'team')) return fail('Only administrators can assign project managers.', 403)
  if (amount !== null && (!Number.isFinite(amount) || amount < 0)) return fail('Enter a valid project budget.', 400)
  try {
    const db = getFirebaseAdminDb()
    const clientRef = db.collection('clients').doc(clientId)
    const client = await clientRef.get()
    if (!client.exists) return fail('Selected client organisation was not found.', 404)
    const managerUid = typeof body.managerUid === 'string' && body.managerUid ? body.managerUid : session.uid
    if (body.managerUid && body.managerUid !== session.uid) { const manager = await db.collection('adminUsers').doc(managerUid).get(); const data = manager.data(); if (!manager.exists || data?.active !== true || typeof data.email !== 'string' || !data.email.toLowerCase().endsWith('@reelspandigital.ltd')) return fail('Choose an active Reel Span team member.', 400) }
    const ref = db.collection('projects').doc()
    const reference = `RSD-PRJ-${ref.id.slice(0, 8).toUpperCase()}`
    const activityRef = db.collection('adminActivity').doc()
    const record = { reference, clientId, clientReference: client.get('reference') ?? clientId, organisation: client.get('organisation') || client.get('name') || '', name, description: typeof body.description === 'string' ? body.description.trim().slice(0, 5000) : '', status, priority: ['low', 'normal', 'high', 'urgent'].includes(String(body.priority)) ? body.priority : 'normal', managerUid, contactId: typeof body.contactId === 'string' ? body.contactId : '', startDate: typeof body.startDate === 'string' ? body.startDate : '', targetDate: typeof body.targetDate === 'string' ? body.targetDate : '', budgetAmount: amount, currency, createdAt: FieldValue.serverTimestamp(), updatedAt: FieldValue.serverTimestamp(), createdBy: session.uid }
    await db.runTransaction(async (transaction) => {
      transaction.create(ref, record)
      transaction.update(clientRef, { updatedAt: FieldValue.serverTimestamp() })
      transaction.create(activityRef, { type: 'project.created', projectId: ref.id, projectReference: reference, clientId, clientReference: record.clientReference, actorUid: session.uid, actorEmail: session.email, actorName: session.name, createdAt: FieldValue.serverTimestamp() })
    })
    const saved = await ref.get()
    return NextResponse.json({ project: serialise(saved.id, saved.data() ?? {}) }, { status: 201, headers: { 'Cache-Control': 'no-store' } })
  } catch { return fail('Project could not be created.', 500) }
}

export async function PATCH(request: NextRequest) {
  const session = await getCurrentAdminSession()
  if (!session) return fail('Authentication required.', 401)
  if (!canAccessAdminSection(session.role, 'projects')) return fail('You do not have access to projects.', 403)
  if (request.headers.get('origin') !== request.nextUrl.origin) return fail('Invalid request origin.', 403)
  let body: Record<string, unknown>
  try { body = await request.json() as Record<string, unknown> } catch { return fail('A valid request body is required.', 400) }
  if (typeof body.id !== 'string' || !body.id || body.id.includes('/') || body.id.length > 128) return fail('Invalid project reference.', 400)
  if (body.status !== undefined && (typeof body.status !== 'string' || !states.includes(body.status as typeof states[number]))) return fail('Choose a valid project status.', 400)
  if (body.priority !== undefined && !['low','normal','high','urgent'].includes(String(body.priority))) return fail('Choose a valid project priority.', 400)
  if (body.targetDate !== undefined && body.targetDate !== '' && (typeof body.targetDate !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(body.targetDate))) return fail('Enter a valid target date.', 400)
  if (body.managerUid !== undefined && !canAccessAdminSection(session.role, 'team')) return fail('Only administrators can assign project managers.', 403)
  try {
    const db = getFirebaseAdminDb(), ref = db.collection('projects').doc(body.id), activityRef = db.collection('adminActivity').doc()
    await db.runTransaction(async transaction => {
      const current = await transaction.get(ref)
      if (!current.exists) throw new Error('PROJECT_NOT_FOUND')
      const update: Record<string, unknown> = { updatedAt: FieldValue.serverTimestamp(), updatedBy: session.uid }
      if (body.status !== undefined) update.status = body.status
      if (body.priority !== undefined) update.priority = body.priority
      if (body.targetDate !== undefined) update.targetDate = body.targetDate
      if (body.managerUid !== undefined) {
        if (body.managerUid) { const manager = await db.collection('adminUsers').doc(body.managerUid as string).get(); const data = manager.data(); if (!manager.exists || data?.active !== true || typeof data.email !== 'string' || !data.email.toLowerCase().endsWith('@reelspandigital.ltd')) throw new Error('INVALID_MANAGER') }
        update.managerUid = body.managerUid || ''
      }
      transaction.update(ref, update as FirebaseFirestore.UpdateData<FirebaseFirestore.DocumentData>)
      transaction.create(activityRef, { type: 'project.updated', projectId: body.id, projectReference: current.get('reference') ?? body.id, changedFields: Object.keys(update).filter(key => !['updatedAt','updatedBy'].includes(key)), actorUid: session.uid, actorEmail: session.email, actorName: session.name, createdAt: FieldValue.serverTimestamp() })
    })
    const saved = await ref.get()
    return NextResponse.json({ project: serialise(saved.id, saved.data() ?? {}) }, { headers: { 'Cache-Control': 'no-store' } })
  } catch (error) {
    if (error instanceof Error && error.message === 'PROJECT_NOT_FOUND') return fail('Project not found.', 404)
    if (error instanceof Error && error.message === 'INVALID_MANAGER') return fail('Choose an active Reel Span team member.', 400)
    return fail('Project could not be updated.', 500)
  }
}
