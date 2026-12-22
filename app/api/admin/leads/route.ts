import { NextRequest, NextResponse } from 'next/server'
import { FieldValue, Timestamp, type DocumentData } from 'firebase-admin/firestore'
import { getFirebaseAdminDb } from '@/lib/firebase/admin'
import { getCurrentAdminSession } from '@/lib/admin/auth'
import { canAccessAdminSection } from '@/lib/admin/permissions'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const stages = ['new', 'contacted', 'qualified', 'proposal_in_progress', 'proposal_sent', 'negotiation', 'won', 'lost', 'nurturing'] as const
type Stage = typeof stages[number]
const fail = (message: string, status: number) => NextResponse.json({ error: message }, { status, headers: { 'Cache-Control': 'no-store' } })
const iso = (value: unknown) => value instanceof Timestamp ? value.toDate().toISOString() : null

function serialize(id: string, data: DocumentData) {
  return {
    id,
    reference: data.reference ?? `RSD-LEAD-${id.slice(0, 8).toUpperCase()}`,
    name: data.name ?? '',
    organisation: data.organisation ?? '',
    primaryEmail: data.primaryEmail ?? '',
    telephone: data.telephone ?? '',
    country: data.country ?? '',
    source: data.source ?? 'unknown',
    sourceType: data.sourceType ?? 'contact',
    service: data.service ?? '',
    topic: data.topic ?? '',
    message: data.message ?? '',
    objective: data.objective ?? '',
    budget: data.budget ?? '',
    timeline: data.timeline ?? '',
    stage: stages.includes(data.stage) ? data.stage : 'new',
    ownerUid: data.ownerUid ?? null,
    nextFollowUpAt: iso(data.nextFollowUpAt),
    lostReason: data.lostReason ?? '',
    clientId: data.clientId ?? null,
    clientReference: data.clientReference ?? null,
    createdAt: iso(data.createdAt),
    updatedAt: iso(data.updatedAt),
  }
}

export async function GET() {
  const session = await getCurrentAdminSession()
  if (!session) return fail('Authentication required.', 401)
  if (!canAccessAdminSection(session.role, 'leads')) return fail('You do not have access to leads.', 403)
  try {
    const snapshot = await getFirebaseAdminDb().collection('leads').orderBy('createdAt', 'desc').limit(250).get()
    return NextResponse.json({ leads: snapshot.docs.map((doc) => serialize(doc.id, doc.data())) }, { headers: { 'Cache-Control': 'no-store' } })
  } catch { return fail('Leads could not be loaded. Check the server Firebase configuration.', 500) }
}

export async function PATCH(request: NextRequest) {
  const session = await getCurrentAdminSession()
  if (!session) return fail('Authentication required.', 401)
  if (!canAccessAdminSection(session.role, 'leads')) return fail('You do not have access to leads.', 403)
  if (request.headers.get('origin') !== request.nextUrl.origin) return fail('Invalid request origin.', 403)

  let body: { id?: unknown; stage?: unknown; nextFollowUpAt?: unknown; estimatedValue?: unknown; lostReason?: unknown }
  try { body = await request.json() as typeof body } catch { return fail('A valid request body is required.', 400) }
  if (typeof body.id !== 'string' || body.id.length < 8 || body.id.length > 128 || body.id.includes('/')) return fail('Invalid lead reference.', 400)
  if (body.stage !== undefined && (typeof body.stage !== 'string' || !stages.includes(body.stage as Stage))) return fail('Choose a valid pipeline stage.', 400)
  if (body.lostReason !== undefined && (typeof body.lostReason !== 'string' || body.lostReason.length > 500)) return fail('Lost reason is too long.', 400)
  if (body.stage === 'lost' && (!body.lostReason || typeof body.lostReason !== 'string' || !body.lostReason.trim())) return fail('Add a reason before marking a lead as lost.', 400)
  if (body.estimatedValue !== undefined && body.estimatedValue !== null && (typeof body.estimatedValue !== 'number' || !Number.isFinite(body.estimatedValue) || body.estimatedValue < 0)) return fail('Enter a valid estimated value.', 400)
  if (body.nextFollowUpAt !== undefined && body.nextFollowUpAt !== null && (typeof body.nextFollowUpAt !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(body.nextFollowUpAt))) return fail('Enter a valid follow-up date.', 400)

  try {
    const db = getFirebaseAdminDb()
    const ref = db.collection('leads').doc(body.id)
    const activityRef = db.collection('adminActivity').doc()
    await db.runTransaction(async (transaction) => {
      const current = await transaction.get(ref)
      if (!current.exists) throw new Error('LEAD_NOT_FOUND')
      const update: Record<string, unknown> = { updatedAt: FieldValue.serverTimestamp(), updatedBy: session.uid }
      if (body.stage !== undefined) update.stage = body.stage
      if (body.nextFollowUpAt !== undefined) update.nextFollowUpAt = body.nextFollowUpAt ? Timestamp.fromDate(new Date(`${body.nextFollowUpAt}T12:00:00.000Z`)) : null
      if (body.estimatedValue !== undefined) update.estimatedValue = body.estimatedValue
      if (body.lostReason !== undefined) update.lostReason = body.lostReason.trim()
      transaction.update(ref, update)
      transaction.create(activityRef, {
        type: body.stage !== undefined ? 'lead.stage_changed' : 'lead.updated',
        leadId: body.id,
        leadReference: current.get('reference') ?? body.id,
        previousStage: current.get('stage') ?? 'new',
        newStage: body.stage ?? current.get('stage') ?? 'new',
        actorUid: session.uid,
        actorEmail: session.email,
        actorName: session.name,
        createdAt: FieldValue.serverTimestamp(),
      })
    })
    const saved = await ref.get()
    return NextResponse.json({ lead: serialize(saved.id, saved.data() ?? {}) }, { headers: { 'Cache-Control': 'no-store' } })
  } catch (error) {
    if (error instanceof Error && error.message === 'LEAD_NOT_FOUND') return fail('Lead not found.', 404)
    return fail('Lead changes could not be saved.', 500)
  }
}
