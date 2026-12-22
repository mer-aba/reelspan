import { NextRequest, NextResponse } from 'next/server'
import { FieldValue, Timestamp } from 'firebase-admin/firestore'
import { getFirebaseAdminDb } from '@/lib/firebase/admin'
import { getCurrentAdminSession } from '@/lib/admin/auth'
import { canAccessAdminSection } from '@/lib/admin/permissions'
import { createAdminNotification } from '@/lib/admin/notifications'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const fail = (message: string, status: number) =>
  NextResponse.json({ error: message }, { status, headers: { 'Cache-Control': 'no-store' } })
const statuses = ['todo', 'in_progress', 'in_review', 'completed', 'blocked'] as const
const serialise = (id: string, data: FirebaseFirestore.DocumentData) => ({
  id, reference: data.reference ?? id, title: data.title ?? '', description: data.description ?? '',
  projectId: data.projectId ?? null, projectReference: data.projectReference ?? null,
  clientId: data.clientId ?? null, organisation: data.organisation ?? '',
  assigneeUid: data.assigneeUid ?? '', dueDate: data.dueDate ?? '',
  priority: data.priority ?? 'normal', status: data.status ?? 'todo',
  createdAt: data.createdAt instanceof Timestamp ? data.createdAt.toDate().toISOString() : null,
})

export async function GET() {
  const session = await getCurrentAdminSession()
  if (!session) return fail('Authentication required.', 401)
  if (!canAccessAdminSection(session.role, 'tasks')) return fail('You do not have access to tasks.', 403)
  try {
    const snapshot = await getFirebaseAdminDb().collection('tasks').orderBy('createdAt', 'desc').limit(300).get()
    return NextResponse.json({ tasks: snapshot.docs.map(doc => serialise(doc.id, doc.data())) }, { headers: { 'Cache-Control': 'no-store' } })
  } catch {
    return fail('Tasks could not be loaded.', 500)
  }
}

export async function POST(request: NextRequest) {
  const session = await getCurrentAdminSession()
  if (!session) return fail('Authentication required.', 401)
  if (!canAccessAdminSection(session.role, 'tasks')) return fail('You do not have access to tasks.', 403)
  if (request.headers.get('origin') !== request.nextUrl.origin) return fail('Invalid request origin.', 403)

  let body: Record<string, unknown>
  try { body = await request.json() as Record<string, unknown> } catch { return fail('A valid request body is required.', 400) }
  const title = typeof body.title === 'string' ? body.title.trim() : ''
  const projectId = typeof body.projectId === 'string' ? body.projectId : ''
  if (title.length < 3 || title.length > 180) return fail('Enter a task title between 3 and 180 characters.', 400)
  if (!projectId || projectId.includes('/') || projectId.length > 128) return fail('Select a project.', 400)
  if (body.dueDate && (typeof body.dueDate !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(body.dueDate))) return fail('Enter a valid due date.', 400)
  if (typeof body.description === 'string' && body.description.length > 3000) return fail('Task description is too long.', 400)

  try {
    const db = getFirebaseAdminDb()
    const projectRef = db.collection('projects').doc(projectId)
    const project = await projectRef.get()
    if (!project.exists) return fail('Project not found.', 404)
    const assigneeUid = typeof body.assigneeUid === 'string' && body.assigneeUid ? body.assigneeUid : session.uid
    if (body.assigneeUid && body.assigneeUid !== session.uid) {
      if (!canAccessAdminSection(session.role, 'team')) return fail('Only administrators can assign tasks to other team members.', 403)
      const member = await db.collection('adminUsers').doc(assigneeUid).get()
      const data = member.data()
      if (!member.exists || data?.active !== true || typeof data.email !== 'string' || !data.email.toLowerCase().endsWith('@reelspandigital.ltd')) return fail('Choose an active Reel Span team member.', 400)
    }
    const ref = db.collection('tasks').doc()
    const reference = 'RSD-TSK-' + ref.id.slice(0, 8).toUpperCase()
    const activityRef = db.collection('adminActivity').doc()
    const record = {
      reference, title, description: typeof body.description === 'string' ? body.description.trim() : '',
      projectId, projectReference: project.get('reference') ?? projectId,
      clientId: project.get('clientId') ?? null, organisation: project.get('organisation') ?? '',
      assigneeUid, dueDate: typeof body.dueDate === 'string' ? body.dueDate : '',
      priority: ['low', 'normal', 'high', 'urgent'].includes(String(body.priority)) ? body.priority : 'normal',
      status: 'todo', createdAt: FieldValue.serverTimestamp(), updatedAt: FieldValue.serverTimestamp(), createdBy: session.uid,
    }
    await db.runTransaction(async transaction => {
      transaction.create(ref, record)
      transaction.create(activityRef, {
        type: 'task.created', taskId: ref.id, taskReference: reference,
        projectId, projectReference: record.projectReference,
        actorUid: session.uid, actorEmail: session.email, actorName: session.name,
        createdAt: FieldValue.serverTimestamp(),
      })
    })
    if (assigneeUid !== session.uid) {
      await createAdminNotification({
        recipientUid: assigneeUid, type: 'task_assigned', title: 'New task assigned',
        message: title, href: '/admin/tasks', sourceType: 'task', sourceId: ref.id,
        dedupeKey: `task:assigned:${ref.id}:${assigneeUid}`,
      }).catch(() => undefined)
    }
    const saved = await ref.get()
    return NextResponse.json({ task: serialise(saved.id, saved.data() ?? {}) }, { status: 201, headers: { 'Cache-Control': 'no-store' } })
  } catch {
    return fail('Task could not be created.', 500)
  }
}

export async function PATCH(request: NextRequest) {
  const session = await getCurrentAdminSession()
  if (!session) return fail('Authentication required.', 401)
  if (!canAccessAdminSection(session.role, 'tasks')) return fail('You do not have access to tasks.', 403)
  if (request.headers.get('origin') !== request.nextUrl.origin) return fail('Invalid request origin.', 403)

  let body: Record<string, unknown>
  try { body = await request.json() as Record<string, unknown> } catch { return fail('A valid request body is required.', 400) }
  if (typeof body.id !== 'string' || !body.id || body.id.includes('/') || body.id.length > 128) return fail('Choose a valid task.', 400)
  if (body.status !== undefined && (typeof body.status !== 'string' || !statuses.includes(body.status as typeof statuses[number]))) return fail('Choose a valid task status.', 400)
  if (body.assigneeUid !== undefined && !canAccessAdminSection(session.role, 'team')) return fail('Only administrators can reassign tasks.', 403)
  if (body.assigneeUid !== undefined && (typeof body.assigneeUid !== 'string' || body.assigneeUid.length > 128 || body.assigneeUid.includes('/'))) return fail('Choose a valid assignee.', 400)
  if (body.status === undefined && body.assigneeUid === undefined) return fail('There are no task changes to save.', 400)

  try {
    const db = getFirebaseAdminDb()
    const ref = db.collection('tasks').doc(body.id)
    const activity = db.collection('adminActivity').doc()
    let previousAssigneeUid = ''
    let taskCreatorUid = ''
    await db.runTransaction(async transaction => {
      const current = await transaction.get(ref)
      if (!current.exists) throw new Error('NOT_FOUND')
      previousAssigneeUid = current.get('assigneeUid') ?? ''
      taskCreatorUid = current.get('createdBy') ?? ''
      const update: FirebaseFirestore.UpdateData<FirebaseFirestore.DocumentData> = {
        updatedAt: FieldValue.serverTimestamp(), updatedBy: session.uid,
      }
      if (body.status !== undefined) update.status = body.status
      if (body.assigneeUid !== undefined) {
        if (body.assigneeUid) {
          const member = await db.collection('adminUsers').doc(body.assigneeUid as string).get()
          const data = member.data()
          if (!member.exists || data?.active !== true || typeof data.email !== 'string' || !data.email.toLowerCase().endsWith('@reelspandigital.ltd')) throw new Error('INVALID_ASSIGNEE')
        }
        update.assigneeUid = body.assigneeUid
      }
      transaction.update(ref, update)
      transaction.create(activity, {
        type: body.assigneeUid !== undefined ? 'task.assignee_changed' : 'task.status_changed',
        taskId: body.id, taskReference: current.get('reference') ?? body.id,
        projectId: current.get('projectId') ?? null,
        projectReference: current.get('projectReference') ?? null,
        ...(body.status !== undefined ? { newStatus: body.status } : {}),
        ...(body.assigneeUid !== undefined ? { previousAssigneeUid: current.get('assigneeUid') ?? null, newAssigneeUid: body.assigneeUid || null } : {}),
        actorUid: session.uid, actorEmail: session.email, actorName: session.name,
        createdAt: FieldValue.serverTimestamp(),
      })
    })
    if (typeof body.assigneeUid === 'string' && body.assigneeUid && body.assigneeUid !== previousAssigneeUid && body.assigneeUid !== session.uid) {
      await createAdminNotification({
        recipientUid: body.assigneeUid, type: 'task_assigned', title: 'Task assigned to you',
        message: 'You have been assigned a task.', href: '/admin/tasks', sourceType: 'task', sourceId: body.id,
        dedupeKey: `task:reassigned:${body.id}:${body.assigneeUid}:${new Date().toISOString().slice(0, 10)}`,
      }).catch(() => undefined)
    }
    if (typeof body.status === 'string' && taskCreatorUid && taskCreatorUid !== session.uid) {
      await createAdminNotification({
        recipientUid: taskCreatorUid, type: 'task_updated', title: 'Task status updated',
        message: `A task status was changed to ${body.status.replaceAll('_', ' ')}.`,
        href: '/admin/tasks', sourceType: 'task', sourceId: body.id,
        dedupeKey: `task:status:${body.id}:${body.status}:${new Date().toISOString().slice(0, 10)}`,
      }).catch(() => undefined)
    }
    const saved = await ref.get()
    return NextResponse.json({ task: serialise(saved.id, saved.data() ?? {}) }, { headers: { 'Cache-Control': 'no-store' } })
  } catch (error) {
    if (error instanceof Error && error.message === 'NOT_FOUND') return fail('Task not found.', 404)
    if (error instanceof Error && error.message === 'INVALID_ASSIGNEE') return fail('Choose an active Reel Span team member.', 400)
    return fail('Task could not be updated.', 500)
  }
}
