import 'server-only'

import { createHash } from 'node:crypto'
import { FieldValue } from 'firebase-admin/firestore'
import { getFirebaseAdminDb } from '@/lib/firebase/admin'

export type NotificationInput = {
  recipientUid: string
  type: 'task_assigned' | 'task_updated' | 'lead_follow_up' | 'milestone_due' | 'task_due' | 'task_overdue' | 'milestone_overdue'
  title: string
  message: string
  href: string
  sourceType: 'task' | 'lead' | 'milestone'
  sourceId: string
  dedupeKey: string
}

const safeHref = (href: string) => href.startsWith('/admin/') || href === '/admin' ? href : '/admin'

export async function createAdminNotification(input: NotificationInput) {
  if (!input.recipientUid || !input.sourceId || !input.dedupeKey) return false
  const db = getFirebaseAdminDb()
  const id = createHash('sha256').update(input.dedupeKey).digest('hex').slice(0, 40)
  const ref = db.collection('adminNotifications').doc(id)
  return await db.runTransaction(async transaction => {
    const existing = await transaction.get(ref)
    if (existing.exists) return false
    transaction.create(ref, {
      recipientUid: input.recipientUid,
      type: input.type,
      title: input.title.slice(0, 120),
      message: input.message.slice(0, 400),
      href: safeHref(input.href),
      sourceType: input.sourceType,
      sourceId: input.sourceId,
      dedupeKey: input.dedupeKey,
      readAt: null,
      createdAt: FieldValue.serverTimestamp(),
    })
    return true
  })
}
