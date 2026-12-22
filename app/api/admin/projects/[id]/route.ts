import { NextRequest, NextResponse } from 'next/server'
import { FieldValue, Timestamp } from 'firebase-admin/firestore'
import { getFirebaseAdminDb } from '@/lib/firebase/admin'
import { getCurrentAdminSession } from '@/lib/admin/auth'
import { canAccessAdminSection } from '@/lib/admin/permissions'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const fail = (message: string, status: number) =>
  NextResponse.json({ error: message }, { status, headers: { 'Cache-Control': 'no-store' } })

const statuses = ['planning', 'in_progress', 'on_hold', 'review', 'completed', 'cancelled'] as const
const priorities = ['low', 'normal', 'high', 'urgent'] as const
const iso = (value: unknown) => value instanceof Timestamp ? value.toDate().toISOString() : null
const validId = (value: string) => Boolean(value) && value.length <= 128 && !value.includes('/')
const validDate = (value: string) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const date = new Date(value + 'T00:00:00.000Z')
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value
}

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await getCurrentAdminSession()
  if (!session) return fail('Authentication required.', 401)
  if (!canAccessAdminSection(session.role, 'projects')) return fail('You do not have access to projects.', 403)

  const { id } = await params
  if (!validId(id)) return fail('Invalid project reference.', 400)

  try {
    const db = getFirebaseAdminDb()
    const ref = db.collection('projects').doc(id)
    const doc = await ref.get()
    if (!doc.exists) return fail('Project not found.', 404)

    const [milestones, tasks, activity, notes, client] = await Promise.all([
      ref.collection('milestones').orderBy('createdAt', 'asc').limit(200).get(),
      db.collection('tasks').where('projectId', '==', id).limit(200).get(),
      db.collection('adminActivity').where('projectId', '==', id).limit(150).get(),
      ref.collection('notes').orderBy('createdAt', 'desc').limit(100).get(),
      typeof doc.get('clientId') === 'string' ? db.collection('clients').doc(doc.get('clientId')).get() : Promise.resolve(null),
    ])

    const data = doc.data() ?? {}
    const timeline = [
      ...activity.docs.filter(item => item.get('type') !== 'project.note_added').map(item => {
        const entry = item.data()
        return { id: item.id, kind: 'activity', type: entry.type ?? 'project.updated', summary: entry.summary ?? entry.milestoneTitle ?? entry.type ?? 'Project activity', actorName: entry.actorName ?? '', createdAt: iso(entry.createdAt) }
      }),
      ...notes.docs.map(item => {
        const entry = item.data()
        return { id: item.id, kind: 'note', type: 'project.note_added', summary: entry.body ?? '', actorName: entry.actorName ?? '', createdAt: iso(entry.createdAt) }
      }),
    ].sort((a, b) => (b.createdAt ?? '').localeCompare(a.createdAt ?? ''))

    return NextResponse.json({
      project: {
        id: doc.id, reference: data.reference ?? id, clientId: data.clientId ?? '',
        clientReference: data.clientReference ?? '', organisation: data.organisation ?? '',
        name: data.name ?? '', description: data.description ?? '',
        status: statuses.includes(data.status) ? data.status : 'planning',
        priority: priorities.includes(data.priority) ? data.priority : 'normal',
        managerUid: data.managerUid ?? '', startDate: data.startDate ?? '',
        targetDate: data.targetDate ?? '', budgetAmount: data.budgetAmount ?? null,
        currency: data.currency ?? 'UGX', createdAt: iso(data.createdAt), updatedAt: iso(data.updatedAt),
      },
      client: client?.exists ? { id: client.id, reference: client.get('reference') ?? '', name: client.get('name') ?? '', email: client.get('email') ?? '' } : null,
      milestones: milestones.docs.map(item => {
        const milestone = item.data()
        return { id: item.id, title: milestone.title ?? '', description: milestone.description ?? '', dueDate: milestone.dueDate ?? '', status: milestone.status ?? 'not_started', createdAt: iso(milestone.createdAt), updatedAt: iso(milestone.updatedAt) }
      }),
      tasks: tasks.docs.map(item => {
        const task = item.data()
        return { id: item.id, reference: task.reference ?? item.id, title: task.title ?? '', description: task.description ?? '', status: task.status ?? 'todo', dueDate: task.dueDate ?? '', priority: task.priority ?? 'normal', assigneeUid: task.assigneeUid ?? '' }
      }).sort((a, b) => a.title.localeCompare(b.title)),
      timeline,
    }, { headers: { 'Cache-Control': 'no-store' } })
  } catch {
    return fail('Project workspace could not be loaded.', 500)
  }
}

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await getCurrentAdminSession()
  if (!session) return fail('Authentication required.', 401)
  if (!canAccessAdminSection(session.role, 'projects')) return fail('You do not have access to projects.', 403)
  if (request.headers.get('origin') !== request.nextUrl.origin) return fail('Invalid request origin.', 403)

  const { id } = await params
  if (!validId(id)) return fail('Invalid project reference.', 400)

  let body: Record<string, unknown>
  try { body = await request.json() as Record<string, unknown> } catch { return fail('A valid request body is required.', 400) }

  const update: Record<string, unknown> = { updatedAt: FieldValue.serverTimestamp(), updatedBy: session.uid }
  if (body.name !== undefined) {
    if (typeof body.name !== 'string' || body.name.trim().length < 3 || body.name.trim().length > 160) return fail('Enter a project name between 3 and 160 characters.', 400)
    update.name = body.name.trim()
  }
  if (body.description !== undefined) {
    if (typeof body.description !== 'string' || body.description.length > 5000) return fail('Project scope must be 5,000 characters or fewer.', 400)
    update.description = body.description.trim()
  }
  if (body.status !== undefined) {
    if (typeof body.status !== 'string' || !statuses.includes(body.status as typeof statuses[number])) return fail('Choose a valid project status.', 400)
    update.status = body.status
  }
  if (body.priority !== undefined) {
    if (typeof body.priority !== 'string' || !priorities.includes(body.priority as typeof priorities[number])) return fail('Choose a valid project priority.', 400)
    update.priority = body.priority
  }
  for (const field of ['startDate', 'targetDate'] as const) {
    if (body[field] !== undefined) {
      if (typeof body[field] !== 'string' || (body[field] !== '' && !validDate(body[field]))) return fail('Enter a valid project date.', 400)
      update[field] = body[field]
    }
  }
  if (body.budgetAmount !== undefined) {
    const amount = body.budgetAmount === '' || body.budgetAmount === null ? null : Number(body.budgetAmount)
    if (amount !== null && (!Number.isFinite(amount) || amount < 0)) return fail('Enter a valid project budget.', 400)
    update.budgetAmount = amount
  }
  if (body.currency !== undefined) {
    if (body.currency !== 'UGX' && body.currency !== 'USD') return fail('Choose UGX or USD as the project currency.', 400)
    update.currency = body.currency
  }
  if (body.managerUid !== undefined) {
    if (!canAccessAdminSection(session.role, 'team')) return fail('Only administrators can assign project managers.', 403)
    if (typeof body.managerUid !== 'string' || body.managerUid.length > 128 || body.managerUid.includes('/')) return fail('Choose a valid project manager.', 400)
    if (body.managerUid) {
      const manager = await getFirebaseAdminDb().collection('adminUsers').doc(body.managerUid).get()
      const data = manager.data()
      if (!manager.exists || data?.active !== true || typeof data.email !== 'string' || !data.email.toLowerCase().endsWith('@reelspandigital.ltd')) return fail('Choose an active Reel Span team member.', 400)
    }
    update.managerUid = body.managerUid
  }
  if (Object.keys(update).length === 2) return fail('There are no project changes to save.', 400)

  try {
    const db = getFirebaseAdminDb()
    const ref = db.collection('projects').doc(id)
    const activity = db.collection('adminActivity').doc()
    await db.runTransaction(async transaction => {
      const current = await transaction.get(ref)
      if (!current.exists) throw new Error('PROJECT_NOT_FOUND')
      transaction.update(ref, update as FirebaseFirestore.UpdateData<FirebaseFirestore.DocumentData>)
      transaction.create(activity, {
        type: 'project.updated', projectId: id, projectReference: current.get('reference') ?? id,
        changedFields: Object.keys(update).filter(key => !['updatedAt', 'updatedBy'].includes(key)),
        actorUid: session.uid, actorEmail: session.email, actorName: session.name,
        createdAt: FieldValue.serverTimestamp(),
      })
    })
    const saved = await ref.get()
    const data = saved.data() ?? {}
    return NextResponse.json({
      project: {
        id: saved.id, reference: data.reference ?? id, clientId: data.clientId ?? '',
        clientReference: data.clientReference ?? '', organisation: data.organisation ?? '',
        name: data.name ?? '', description: data.description ?? '', status: data.status ?? 'planning',
        priority: data.priority ?? 'normal', managerUid: data.managerUid ?? '',
        startDate: data.startDate ?? '', targetDate: data.targetDate ?? '',
        budgetAmount: data.budgetAmount ?? null, currency: data.currency ?? 'UGX',
        createdAt: iso(data.createdAt), updatedAt: iso(data.updatedAt),
      },
    }, { headers: { 'Cache-Control': 'no-store' } })
  } catch (error) {
    if (error instanceof Error && error.message === 'PROJECT_NOT_FOUND') return fail('Project not found.', 404)
    return fail('Project could not be updated.', 500)
  }
}
