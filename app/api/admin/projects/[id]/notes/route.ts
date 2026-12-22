import { NextRequest, NextResponse } from 'next/server'
import { FieldValue } from 'firebase-admin/firestore'
import { getFirebaseAdminDb } from '@/lib/firebase/admin'
import { getCurrentAdminSession } from '@/lib/admin/auth'
import { canAccessAdminSection } from '@/lib/admin/permissions'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const fail = (message: string, status: number) =>
  NextResponse.json({ error: message }, { status, headers: { 'Cache-Control': 'no-store' } })

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await getCurrentAdminSession()
  if (!session) return fail('Authentication required.', 401)
  if (!canAccessAdminSection(session.role, 'projects')) return fail('You do not have access to projects.', 403)
  if (request.headers.get('origin') !== request.nextUrl.origin) return fail('Invalid request origin.', 403)

  const { id } = await params
  if (!id || id.length > 128 || id.includes('/')) return fail('Invalid project reference.', 400)

  let body: Record<string, unknown>
  try { body = await request.json() as Record<string, unknown> } catch { return fail('A valid request body is required.', 400) }
  const note = typeof body.body === 'string' ? body.body.trim() : ''
  if (note.length < 2 || note.length > 4000) return fail('Enter a project note between 2 and 4,000 characters.', 400)

  try {
    const db = getFirebaseAdminDb()
    const projectRef = db.collection('projects').doc(id)
    const noteRef = projectRef.collection('notes').doc()
    const activityRef = db.collection('adminActivity').doc()
    await db.runTransaction(async transaction => {
      const project = await transaction.get(projectRef)
      if (!project.exists) throw new Error('PROJECT_NOT_FOUND')
      transaction.create(noteRef, {
        body: note, actorUid: session.uid, actorName: session.name,
        actorEmail: session.email, createdAt: FieldValue.serverTimestamp(),
      })
      transaction.create(activityRef, {
        type: 'project.note_added', projectId: id,
        projectReference: project.get('reference') ?? id, summary: 'Project note added',
        actorUid: session.uid, actorEmail: session.email, actorName: session.name,
        createdAt: FieldValue.serverTimestamp(),
      })
    })
    return NextResponse.json({ success: true, noteId: noteRef.id }, { status: 201, headers: { 'Cache-Control': 'no-store' } })
  } catch (error) {
    if (error instanceof Error && error.message === 'PROJECT_NOT_FOUND') return fail('Project not found.', 404)
    return fail('Project note could not be saved.', 500)
  }
}
