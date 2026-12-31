'use client'

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { Bell, CheckCheck } from 'lucide-react'
import { Button } from '@/components/ui/button'
import styles from './admin-notification-bell.module.css'

type Notification = { id: string; title: string; message: string; href: string; read: boolean; createdAt: string | null }

function relativeTime(value: string | null) {
  if (!value) return 'Just now'
  const seconds = Math.max(0, Math.floor((Date.now() - new Date(value).getTime()) / 1000))
  if (seconds < 60) return 'Just now'
  if (seconds < 3600) return Math.floor(seconds / 60) + 'm ago'
  if (seconds < 86400) return Math.floor(seconds / 3600) + 'h ago'
  return Math.floor(seconds / 86400) + 'd ago'
}

export function AdminNotificationBell() {
  const [items, setItems] = useState<Notification[]>([])
  const [unread, setUnread] = useState(0)
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)

  const load = useCallback(async () => {
    try {
      const response = await fetch('/api/admin/notifications', { cache: 'no-store' })
      if (!response.ok) return
      const data = await response.json() as { notifications?: Notification[]; unreadCount?: number }
      setItems(data.notifications ?? [])
      setUnread(data.unreadCount ?? 0)
    } catch { /* Keep the last known notification state during transient failures. */ }
  }, [])

  useEffect(() => {
    void load()
    const timer = window.setInterval(() => void load(), 60_000)
    return () => window.clearInterval(timer)
  }, [load])

  async function markRead(id: string) {
    setBusy(true)
    try {
      const response = await fetch('/api/admin/notifications', {
        method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id }),
      })
      if (response.ok) await load()
    } finally { setBusy(false) }
  }

  async function markAllRead() {
    setBusy(true)
    try {
      const response = await fetch('/api/admin/notifications', {
        method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ markAll: true }),
      })
      if (response.ok) await load()
    } finally { setBusy(false) }
  }

  return (
    <div className={styles.root}>
      <Button variant="ghost" size="icon" className={styles.trigger} type="button" aria-label={unread ? `Notifications, ${unread} unread` : 'Notifications'} aria-expanded={open} onClick={() => { setOpen(value => !value); if (!open) void load() }}>
        <Bell aria-hidden="true" />
        {unread > 0 && <span className={styles.count}>{unread > 99 ? '99+' : unread}</span>}
      </Button>
      {open && <>
        <button className={styles.dismiss} aria-label="Close notifications" onClick={() => setOpen(false)} />
        <section className={styles.panel} aria-label="Notifications">
          <header><div><strong>Notifications</strong><span>{unread ? unread + ' unread' : 'You are all caught up'}</span></div><Button variant="ghost" size="sm" disabled={!unread || busy} onClick={() => void markAllRead()}><CheckCheck size={15}/> Mark all read</Button></header>
          <div className={styles.list}>
            {items.map(item => <article key={item.id} className={!item.read ? styles.unread : ''}>
              <Link href={item.href} onClick={() => { setOpen(false); if (!item.read) void markRead(item.id) }}>
                <span className={styles.dot} aria-hidden="true"/><span className={styles.copy}><strong>{item.title}</strong><span>{item.message}</span><small>{relativeTime(item.createdAt)}</small></span>
              </Link>
              {!item.read && <button className={styles.readButton} disabled={busy} aria-label={'Mark '+item.title+' as read'} onClick={() => void markRead(item.id)}/>}
            </article>)}
            {!items.length && <p className={styles.empty}>No notifications yet. Important task assignments and upcoming deadlines will appear here.</p>}
          </div>
          <footer><Link href="/admin/notifications" onClick={() => setOpen(false)}>View notification history</Link></footer>
        </section>
      </>}
    </div>
  )
}
