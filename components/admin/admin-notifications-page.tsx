'use client'

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { Bell, CheckCheck, RefreshCw } from 'lucide-react'
import { Button } from '@/components/ui/button'
import styles from './admin-notifications-page.module.css'

type Item = { id: string; title: string; message: string; href: string; read: boolean; createdAt: string | null }

export function AdminNotificationsPage() {
  const [items, setItems] = useState<Item[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const load = useCallback(async () => {
    setLoading(true); setError('')
    try {
      const response = await fetch('/api/admin/notifications', { cache: 'no-store' })
      const data = await response.json() as { notifications?: Item[]; error?: string }
      if (!response.ok) throw new Error(data.error ?? 'Notifications could not be loaded.')
      setItems(data.notifications ?? [])
    } catch (e) { setError(e instanceof Error ? e.message : 'Notifications could not be loaded.') }
    finally { setLoading(false) }
  }, [])
  useEffect(() => { void load() }, [load])
  async function markAll() {
    const response = await fetch('/api/admin/notifications', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ markAll: true }) })
    if (response.ok) await load()
  }
  async function markRead(id: string) {
    await fetch('/api/admin/notifications', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id }) })
    await load()
  }
  return <div className={styles.wrap}>
    <header className={styles.header}><div><span>WORKSPACE UPDATES</span><h1>Notifications</h1><p>Task assignments, delivery deadlines and CRM follow-ups.</p></div><div><Button variant="outline" onClick={() => void load()} disabled={loading}><RefreshCw size={15}/> Refresh</Button><Button variant="outline" onClick={() => void markAll()} disabled={!items.some(item => !item.read)}><CheckCheck size={15}/> Mark all read</Button></div></header>
    {error && <p className={styles.error} role="alert">{error}</p>}
    <section className={styles.list} aria-live="polite">
      {items.map(item => <article key={item.id} className={!item.read ? styles.unread : ''}><span className={styles.icon}><Bell size={17}/></span><div><strong>{item.title}</strong><p>{item.message}</p><small>{item.createdAt ? new Date(item.createdAt).toLocaleString() : 'Recently'}</small></div><div className={styles.actions}>{!item.read && <Button size="sm" variant="ghost" onClick={() => void markRead(item.id)}>Mark read</Button>}<Link href={item.href}>Open</Link></div></article>)}
      {!loading && !items.length && <div className={styles.empty}><Bell size={26}/><strong>You’re all caught up</strong><p>New notifications will appear here when something needs your attention.</p></div>}
      {loading && <p className={styles.loading}>Loading notifications…</p>}
    </section>
  </div>
}
