import { NextRequest, NextResponse } from 'next/server'
import { FieldValue, Timestamp } from 'firebase-admin/firestore'
import { getFirebaseAdminDb } from '@/lib/firebase/admin'
import { getCurrentAdminSession } from '@/lib/admin/auth'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const fail = (message: string, status: number) => NextResponse.json({ error: message }, { status, headers: { 'Cache-Control': 'no-store' } })

export async function GET() {
  const session = await getCurrentAdminSession()
  if (!session) return fail('Authentication required.', 401)
  try {
    const db = getFirebaseAdminDb()
    const notificationsQuery = db.collection('adminNotifications')
      .where('recipientUid', '==', session.uid)
      .orderBy('createdAt', 'desc')
      .limit(50)
    const [snapshot, unreadSnapshot] = await Promise.all([
      notificationsQuery.get(),
      db.collection('adminNotifications').where('recipientUid', '==', session.uid).where('readAt', '==', null).count().get(),
    ])
    const allNotifications = snapshot.docs.map(doc => {
      const data = doc.data()
      return {
        id: doc.id,
        type: data.type ?? 'system',
        title: data.title ?? 'Notification',
        message: data.message ?? '',
        href: typeof data.href === 'string' && (data.href.startsWith('/admin/') || data.href === '/admin') ? data.href : '/admin',
        read: data.readAt !== null && data.readAt !== undefined,
        createdAt: data.createdAt instanceof Timestamp ? data.createdAt.toDate().toISOString() : null,
      }
    }).sort((a, b) => (b.createdAt ?? '').localeCompare(a.createdAt ?? ''))
    const unreadCount = unreadSnapshot.data().count
    const notifications = allNotifications
    return NextResponse.json({ notifications, unreadCount }, { headers: { 'Cache-Control': 'no-store' } })
  } catch {
    return fail('Notifications could not be loaded.', 500)
  }
}

export async function PATCH(request: NextRequest) {
  const session = await getCurrentAdminSession()
  if (!session) return fail('Authentication required.', 401)
  if (request.headers.get('origin') !== request.nextUrl.origin) return fail('Invalid request origin.', 403)
  let body: { id?: unknown; markAll?: unknown }
  try { body = await request.json() as typeof body } catch { return fail('A valid request body is required.', 400) }
  try {
    const db = getFirebaseAdminDb()
    const collection = db.collection('adminNotifications')
    if (body.markAll === true) {
      const snapshot = await collection.where('recipientUid', '==', session.uid).get()
      const unreadDocs = snapshot.docs.filter(doc => doc.get('readAt') == null)
      for (let offset = 0; offset < unreadDocs.length; offset += 400) {
        const batch = db.batch()
        unreadDocs.slice(offset, offset + 400).forEach(doc => batch.update(doc.ref, { readAt: FieldValue.serverTimestamp() }))
        await batch.commit()
      }
      return NextResponse.json({ updated: unreadDocs.length }, { headers: { 'Cache-Control': 'no-store' } })
    }
    if (typeof body.id !== 'string' || !body.id || body.id.length > 128 || body.id.includes('/')) return fail('Choose a valid notification.', 400)
    const ref = collection.doc(body.id)
    const doc = await ref.get()
    if (!doc.exists || doc.get('recipientUid') !== session.uid) return fail('Notification not found.', 404)
    if (doc.get('readAt') == null) await ref.update({ readAt: FieldValue.serverTimestamp() })
    return NextResponse.json({ success: true }, { headers: { 'Cache-Control': 'no-store' } })
  } catch {
    return fail('Notification could not be updated.', 500)
  }
}
