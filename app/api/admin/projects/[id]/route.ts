import { NextResponse } from 'next/server'
import { Timestamp } from 'firebase-admin/firestore'
import { getFirebaseAdminDb } from '@/lib/firebase/admin'
import { getCurrentAdminSession } from '@/lib/admin/auth'
import { canAccessAdminSection } from '@/lib/admin/permissions'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
const fail = (message: string, status: number) => NextResponse.json({ error: message }, { status, headers: { 'Cache-Control': 'no-store' } })
const statuses = ['planning', 'in_progress', 'on_hold', 'review', 'completed', 'cancelled'] as const
const iso = (value: unknown) => value instanceof Timestamp ? value.toDate().toISOString() : null

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await getCurrentAdminSession()
  if (!session) return fail('Authentication required.', 401)
  if (!canAccessAdminSection(session.role, 'projects')) return fail('You do not have access to projects.', 403)
  const { id } = await params
  if (!id || id.includes('/') || id.length > 128) return fail('Invalid project reference.', 400)
  try {
    const db = getFirebaseAdminDb()
    const ref = db.collection('projects').doc(id)
    const doc = await ref.get()
    if (!doc.exists) return fail('Project not found.', 404)
    const data = doc.data() ?? {}
    const [milestones, tasks] = await Promise.all([
      ref.collection('milestones').orderBy('createdAt', 'asc').limit(200).get(),
      db.collection('tasks').where('projectId', '==', id).orderBy('createdAt', 'desc').limit(200).get()
    ])
    return NextResponse.json({
      project: { id: doc.id, reference: data.reference ?? id, clientId: data.clientId ?? '', clientReference: data.clientReference ?? '', organisation: data.organisation ?? '', name: data.name ?? '', description: data.description ?? '', status: statuses.includes(data.status) ? data.status : 'planning', priority: data.priority ?? 'normal', managerUid: data.managerUid ?? '', startDate: data.startDate ?? '', targetDate: data.targetDate ?? '', budgetAmount: data.budgetAmount ?? null, currency: data.currency ?? 'UGX', createdAt: iso(data.createdAt), updatedAt: iso(data.updatedAt) },
      milestones: milestones.docs.map(item => { const m = item.data(); return { id: item.id, title: m.title ?? '', description: m.description ?? '', dueDate: m.dueDate ?? '', status: m.status ?? 'not_started', createdAt: iso(m.createdAt), updatedAt: iso(m.updatedAt) } }),
      tasks: tasks.docs.map(item => { const t = item.data(); return { id: item.id, reference: t.reference ?? item.id, title: t.title ?? '', status: t.status ?? 'todo', dueDate: t.dueDate ?? '', assigneeUid: t.assigneeUid ?? '' } })
    }, { headers: { 'Cache-Control': 'no-store' } })
  } catch { return fail('Project workspace could not be loaded.', 500) }
}
