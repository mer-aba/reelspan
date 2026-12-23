import { NextRequest, NextResponse } from 'next/server'
import { FieldValue, Timestamp, type DocumentData } from 'firebase-admin/firestore'
import { getFirebaseAdminDb } from '@/lib/firebase/admin'
import { getCurrentAdminSession } from '@/lib/admin/auth'
import { canAccessAdminSection } from '@/lib/admin/permissions'
import { createAdminNotification } from '@/lib/admin/notifications'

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
    return NextResponse.json({ leads: snapshot.docs.filter((doc) => !doc.get('mergedInto')).map((doc) => serialize(doc.id, doc.data())) }, { headers: { 'Cache-Control': 'no-store' } })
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
      if (current.get('mergedInto') || current.get('mergeStatus') === 'merging') throw new Error('LEAD_MERGED')
      const update: Record<string, unknown> = { updatedAt: FieldValue.serverTimestamp(), updatedBy: session.uid }
      if (body.stage !== undefined) update.stage = body.stage
      if (body.nextFollowUpAt !== undefined) update.nextFollowUpAt = body.nextFollowUpAt ? Timestamp.fromDate(new Date(`${body.nextFollowUpAt}T12:00:00.000Z`)) : null
      if (body.estimatedValue !== undefined) update.estimatedValue = body.estimatedValue
      if (typeof body.lostReason === 'string') update.lostReason = body.lostReason.trim()
      transaction.update(ref, update as FirebaseFirestore.UpdateData<FirebaseFirestore.DocumentData>)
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
    if (body.nextFollowUpAt && typeof body.nextFollowUpAt === 'string') {
      const ownerUid = saved.get('ownerUid')
      if (typeof ownerUid === 'string' && ownerUid && ownerUid !== session.uid) {
        await createAdminNotification({
          recipientUid: ownerUid, type: 'lead_follow_up', title: 'Lead follow-up scheduled',
          message: `Follow up with ${saved.get('name') ?? saved.get('reference') ?? 'your lead'} on ${body.nextFollowUpAt}.`,
          href: `/admin/leads/${body.id}`, sourceType: 'lead', sourceId: body.id,
          dedupeKey: `lead:followup:${body.id}:${body.nextFollowUpAt}`,
        }).catch(() => undefined)
      }
    }
    return NextResponse.json({ lead: serialize(saved.id, saved.data() ?? {}) }, { headers: { 'Cache-Control': 'no-store' } })
  } catch (error) {
    if (error instanceof Error && error.message === 'LEAD_NOT_FOUND') return fail('Lead not found.', 404)
    if (error instanceof Error && error.message === 'LEAD_MERGED') return fail('This lead was merged. Open the surviving lead record.', 410)
    return fail('Lead changes could not be saved.', 500)
  }
}


export async function POST(request: NextRequest) {
  const session = await getCurrentAdminSession()
  if (!session) return fail('Authentication required.', 401)
  if (!canAccessAdminSection(session.role, 'leads')) return fail('You do not have access to leads.', 403)
  if (request.headers.get('origin') !== request.nextUrl.origin) return fail('Invalid request origin.', 403)

  let body: Record<string, unknown>
  try { body = await request.json() as Record<string, unknown> } catch { return fail('A valid request body is required.', 400) }
  const name = typeof body.name === 'string' ? body.name.trim() : ''
  const email = typeof body.primaryEmail === 'string' ? body.primaryEmail.trim().toLowerCase() : ''
  const organisation = typeof body.organisation === 'string' ? body.organisation.trim() : ''
  const source = typeof body.source === 'string' ? body.source.trim() : 'manual'
  const allowedSources = ['manual', 'referral', 'phone', 'whatsapp', 'walk_in', 'social', 'email', 'event', 'other']
  if (name.length < 2 || name.length > 120) return fail('Enter a contact name between 2 and 120 characters.', 400)
  if (email && (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))) return fail('Enter a valid email address.', 400)
  if (!allowedSources.includes(source)) return fail('Choose a valid lead source.', 400)
  const stage = typeof body.stage === 'string' && stages.includes(body.stage as Stage) ? body.stage as Stage : 'new'
  const nextFollowUpAt = typeof body.nextFollowUpAt === 'string' && /^\\d{4}-\\d{2}-\\d{2}$/.test(body.nextFollowUpAt)
    ? Timestamp.fromDate(new Date(`${body.nextFollowUpAt}T12:00:00.000Z`)) : null
  const fields = {
    name, primaryEmail: email, organisation: organisation.slice(0, 160),
    telephone: typeof body.telephone === 'string' ? body.telephone.trim().slice(0, 40) : '',
    country: typeof body.country === 'string' ? body.country.trim().slice(0, 80) : '',
    service: typeof body.service === 'string' ? body.service.trim().slice(0, 160) : '',
    message: typeof body.message === 'string' ? body.message.trim().slice(0, 5000) : '',
    budget: typeof body.budget === 'string' ? body.budget.trim().slice(0, 120) : '',
    timeline: typeof body.timeline === 'string' ? body.timeline.trim().slice(0, 120) : '',
    source, sourceType: 'manual', stage,
    ownerUid: typeof body.ownerUid === 'string' && body.ownerUid.length <= 128 ? body.ownerUid : session.uid,
    nextFollowUpAt,
    createdAt: FieldValue.serverTimestamp(), updatedAt: FieldValue.serverTimestamp(), createdBy: session.uid,
  }
  try {
    const db = getFirebaseAdminDb()
    const ref = db.collection('leads').doc()
    const reference = `RSD-LEAD-${ref.id.slice(0, 8).toUpperCase()}`
    const activityRef = db.collection('adminActivity').doc()
    await db.runTransaction(async (transaction) => {
      if (email) {
        const duplicate = await transaction.get(db.collection('leads').where('primaryEmail', '==', email).limit(1))
        if (!duplicate.empty) throw new Error('DUPLICATE_LEAD')
      }
      transaction.create(ref, { ...fields, reference })
      transaction.create(activityRef, { type: 'lead.created', leadId: ref.id, leadReference: reference, source, actorUid: session.uid, actorEmail: session.email, actorName: session.name, createdAt: FieldValue.serverTimestamp() })
    })
    const saved = await ref.get()
    return NextResponse.json({ lead: serialize(saved.id, saved.data() ?? {}) }, { status: 201, headers: { 'Cache-Control': 'no-store' } })
  } catch (error) { if (error instanceof Error && error.message === 'DUPLICATE_LEAD') return fail('A lead with this email already exists. Open the existing record instead.', 409); return fail('The lead could not be created.', 500) }
}
