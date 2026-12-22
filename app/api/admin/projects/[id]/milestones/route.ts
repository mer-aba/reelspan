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
const states = ['not_started', 'in_progress', 'blocked', 'completed'] as const
const validDate = (value: string) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const date = new Date(value + 'T00:00:00.000Z')
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value
}
const validId = (value: string) => Boolean(value) && value.length <= 128 && !value.includes('/')

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await getCurrentAdminSession()
  if (!session) return fail('Authentication required.', 401)
  if (!canAccessAdminSection(session.role, 'projects')) return fail('You do not have access to projects.', 403)
  if (request.headers.get('origin') !== request.nextUrl.origin) return fail('Invalid request origin.', 403)

  const { id } = await params
  if (!validId(id)) return fail('Invalid project reference.', 400)
  let body: Record<string, unknown>
  try { body = await request.json() as Record<string, unknown> } catch { return fail('A valid request body is required.', 400) }

  const title = typeof body.title === 'string' ? body.title.trim() : ''
  const description = typeof body.description === 'string' ? body.description.trim() : ''
  const dueDate = typeof body.dueDate === 'string' ? body.dueDate : ''
  if (title.length < 2 || title.length > 160) return fail('Enter a milestone title between 2 and 160 characters.', 400)
  if (description.length > 2000) return fail('Milestone description is too long.', 400)
  if (dueDate && !validDate(dueDate)) return fail('Enter a valid due date.', 400)

  try {
    const db = getFirebaseAdminDb()
    const projectRef = db.collection('projects').doc(id)
    const project = await projectRef.get()
    if (!project.exists) return fail('Project not found.', 404)
    const ref = projectRef.collection('milestones').doc()
    const activity = db.collection('adminActivity').doc()
    const record = {
      title, description, dueDate, status: 'not_started',
      createdAt: FieldValue.serverTimestamp(), updatedAt: FieldValue.serverTimestamp(), createdBy: session.uid,
    }
    await db.runTransaction(async transaction => {
      transaction.create(ref, record)
      transaction.create(activity, {
        type: 'project.milestone_created', projectId: id,
        projectReference: project.get('reference') ?? id, milestoneId: ref.id,
        milestoneTitle: title, actorUid: session.uid, actorEmail: session.email,
        actorName: session.name, createdAt: FieldValue.serverTimestamp(),
      })
    })
    const managerUid = project.get('managerUid')
    if (typeof managerUid === 'string' && managerUid && managerUid !== session.uid) {
      await createAdminNotification({
        recipientUid: managerUid, type: 'milestone_due', title: 'New project milestone',
        message: dueDate ? `${title} · due ${dueDate}` : title, href: `/admin/projects/${id}`,
        sourceType: 'milestone', sourceId: ref.id,
        dedupeKey: `milestone:created:${ref.id}:${managerUid}`,
      }).catch(() => undefined)
    }
    return NextResponse.json({
      milestone: { id: ref.id, title, description, dueDate, status: 'not_started' },
    }, { status: 201, headers: { 'Cache-Control': 'no-store' } })
  } catch {
    return fail('Milestone could not be created.', 500)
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
  if (typeof body.milestoneId !== 'string' || !validId(body.milestoneId)) return fail('Invalid milestone reference.', 400)

  const update: FirebaseFirestore.UpdateData<FirebaseFirestore.DocumentData> = {
    updatedAt: FieldValue.serverTimestamp(), updatedBy: session.uid,
  }
  if (body.status !== undefined) {
    if (typeof body.status !== 'string' || !states.includes(body.status as typeof states[number])) return fail('Choose a valid milestone status.', 400)
    update.status = body.status
  }
  if (body.title !== undefined) {
    if (typeof body.title !== 'string' || body.title.trim().length < 2 || body.title.trim().length > 160) return fail('Enter a valid milestone title.', 400)
    update.title = body.title.trim()
  }
  if (body.description !== undefined) {
    if (typeof body.description !== 'string' || body.description.length > 2000) return fail('Milestone description is too long.', 400)
    update.description = body.description.trim()
  }
  if (body.dueDate !== undefined) {
    if (typeof body.dueDate !== 'string' || (body.dueDate !== '' && !validDate(body.dueDate))) return fail('Enter a valid due date.', 400)
    update.dueDate = body.dueDate
  }
  if (Object.keys(update).length === 2) return fail('There are no milestone changes to save.', 400)

  try {
    const db = getFirebaseAdminDb()
    const projectRef = db.collection('projects').doc(id)
    const ref = projectRef.collection('milestones').doc(body.milestoneId)
    const activity = db.collection('adminActivity').doc()
    await db.runTransaction(async transaction => {
      const project = await transaction.get(projectRef)
      const current = await transaction.get(ref)
      if (!project.exists) throw new Error('PROJECT_NOT_FOUND')
      if (!current.exists) throw new Error('MILESTONE_NOT_FOUND')
      transaction.update(ref, update)
      transaction.create(activity, {
        type: 'project.milestone_updated', projectId: id,
        projectReference: project.get('reference') ?? id, milestoneId: ref.id,
        milestoneTitle: update.title ?? current.get('title') ?? '',
        changedFields: Object.keys(update).filter(key => !['updatedAt', 'updatedBy'].includes(key)),
        actorUid: session.uid, actorEmail: session.email, actorName: session.name,
        createdAt: FieldValue.serverTimestamp(),
      })
    })
    const saved = await ref.get()
    if (typeof body.dueDate === 'string' && body.dueDate) {
      const project = await projectRef.get()
      const managerUid = project.get('managerUid')
      if (typeof managerUid === 'string' && managerUid && managerUid !== session.uid) {
        await createAdminNotification({
          recipientUid: managerUid, type: 'milestone_due', title: 'Milestone deadline updated',
          message: `${saved.get('title') ?? 'Project milestone'} · due ${body.dueDate}`,
          href: `/admin/projects/${id}`, sourceType: 'milestone', sourceId: ref.id,
          dedupeKey: `milestone:deadline:${ref.id}:${body.dueDate}:${managerUid}`,
        }).catch(() => undefined)
      }
    }
    const data = saved.data() ?? {}
    return NextResponse.json({
      milestone: {
        id: saved.id, title: data.title ?? '', description: data.description ?? '',
        dueDate: data.dueDate ?? '', status: data.status ?? 'not_started',
        updatedAt: data.updatedAt instanceof Timestamp ? data.updatedAt.toDate().toISOString() : null,
      },
    }, { headers: { 'Cache-Control': 'no-store' } })
  } catch (error) {
    if (error instanceof Error && error.message === 'PROJECT_NOT_FOUND') return fail('Project not found.', 404)
    if (error instanceof Error && error.message === 'MILESTONE_NOT_FOUND') return fail('Milestone not found.', 404)
    return fail('Milestone could not be updated.', 500)
  }
}
