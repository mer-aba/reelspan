import { NextRequest, NextResponse } from 'next/server'
import { Timestamp } from 'firebase-admin/firestore'
import { getFirebaseAdminDb } from '@/lib/firebase/admin'
import { createAdminNotification } from '@/lib/admin/notifications'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
export const maxDuration = 60

const fail = (message: string, status: number) => NextResponse.json({ error: message }, { status, headers: { 'Cache-Control': 'no-store' } })
const dateKey = (date: Date) => date.toISOString().slice(0, 10)

export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET
  const authorization = request.headers.get('authorization')
  if (!secret || authorization !== `Bearer ${secret}`) return fail('Unauthorized.', 401)

  try {
    const db = getFirebaseAdminDb()
    const now = new Date()
    const today = dateKey(now)
    const tomorrow = new Date(now.getTime() + 24 * 60 * 60 * 1000)
    const horizon = dateKey(tomorrow)
    const [tasks, milestones, leads] = await Promise.all([
      db.collection('tasks').where('dueDate', '<=', horizon).limit(500).get(),
      db.collectionGroup('milestones').where('dueDate', '<=', horizon).limit(500).get(),
      db.collection('leads').where('nextFollowUpAt', '<=', Timestamp.fromDate(new Date(`${horizon}T23:59:59.999Z`))).limit(500).get(),
    ])
    let created = 0
    const jobs: Promise<void>[] = []

    for (const doc of tasks.docs) {
      const data = doc.data()
      const dueDate = typeof data.dueDate === 'string' ? data.dueDate : ''
      if (!dueDate || dueDate > horizon || data.status === 'completed' || data.status === 'cancelled') continue
      const uid = typeof data.assigneeUid === 'string' && data.assigneeUid ? data.assigneeUid : typeof data.createdBy === 'string' ? data.createdBy : ''
      if (!uid) continue
      const overdue = dueDate < today
      jobs.push(createAdminNotification({
        recipientUid: uid, type: overdue ? 'task_overdue' : 'task_due',
        title: overdue ? 'Task overdue' : 'Task due soon',
        message: `${data.title ?? data.reference ?? 'A task'} · due ${dueDate}`,
        href: '/admin/tasks', sourceType: 'task', sourceId: doc.id,
        dedupeKey: `reminder:task:${doc.id}:${overdue ? 'overdue' : dueDate}`,
      }).then(didCreate => { if (didCreate) created++ }))
    }

    for (const doc of milestones.docs) {
      const data = doc.data()
      const dueDate = typeof data.dueDate === 'string' ? data.dueDate : ''
      if (!dueDate || dueDate > horizon || data.status === 'completed') continue
      const projectId = doc.ref.parent.parent?.id
      if (!projectId) continue
      const project = await db.collection('projects').doc(projectId).get()
      const uid = project.get('managerUid')
      if (typeof uid !== 'string' || !uid) continue
      const overdue = dueDate < today
      jobs.push(createAdminNotification({
        recipientUid: uid, type: overdue ? 'milestone_overdue' : 'milestone_due',
        title: overdue ? 'Milestone overdue' : 'Milestone due soon',
        message: `${data.title ?? 'Project milestone'} · due ${dueDate}`,
        href: `/admin/projects/${projectId}`, sourceType: 'milestone', sourceId: doc.id,
        dedupeKey: `reminder:milestone:${doc.id}:${overdue ? 'overdue' : dueDate}`,
      }).then(() => { created++ }))
    }

    for (const doc of leads.docs) {
      const data = doc.data()
      if (['won', 'lost'].includes(data.stage) || !data.ownerUid) continue
      const followUp = data.nextFollowUpAt instanceof Timestamp ? data.nextFollowUpAt.toDate() : null
      if (!followUp || dateKey(followUp) > horizon) continue
      const due = dateKey(followUp)
      jobs.push(createAdminNotification({
        recipientUid: data.ownerUid, type: 'lead_follow_up',
        title: 'Lead follow-up due',
        message: `${data.name ?? data.reference ?? 'Lead'} · follow up ${due < today ? 'is overdue' : 'by ' + due}`,
        href: `/admin/leads/${doc.id}`, sourceType: 'lead', sourceId: doc.id,
        dedupeKey: `reminder:lead:${doc.id}:${due}`,
      }).then(() => { created++ }))
    }

    await Promise.all(jobs)
    return NextResponse.json({ success: true, created, scanned: { tasks: tasks.size, milestones: milestones.size, leads: leads.size }, checkedAt: now.toISOString() }, { headers: { 'Cache-Control': 'no-store' } })
  } catch {
    return fail('Reminder generation failed.', 500)
  }
}
