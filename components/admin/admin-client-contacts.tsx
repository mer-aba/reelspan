'use client'

import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { AlertCircle, Mail, Phone, Plus, RefreshCw, UserRound } from 'lucide-react'
import { Button } from '@/components/ui/button'
import styles from './admin-client-contacts.module.css'

type Method = { id: string; label: string; value: string; isPrimary: boolean; whatsapp?: boolean }
type Contact = { id: string; name: string; jobTitle: string; department: string; emails: Method[]; phones: Method[]; preferredChannel: string; notes: string; isPrimaryContact: boolean; isActive: boolean }
const blank = { name: '', jobTitle: '', department: '', email: '', emailLabel: 'Work', phone: '', phoneLabel: 'Mobile', whatsapp: false, preferredChannel: 'email', isPrimaryContact: false, notes: '' }

export function AdminClientContacts({ clientId }: { clientId: string }) {
  const [contacts, setContacts] = useState<Contact[]>([])
  const [form, setForm] = useState(blank)
  const [showForm, setShowForm] = useState(false)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const load = useCallback(async () => {
    setLoading(true); setError('')
    try {
      const response = await fetch(`/api/admin/clients/${encodeURIComponent(clientId)}/contacts`, { cache: 'no-store' })
      const payload = await response.json() as { contacts?: Contact[]; error?: string }
      if (!response.ok) throw new Error(payload.error ?? 'Could not load contacts.')
      setContacts(payload.contacts ?? [])
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Could not load contacts.') }
    finally { setLoading(false) }
  }, [clientId])
  useEffect(() => { void load() }, [load])
  async function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setSaving(true); setError(''); setNotice('')
    const emails: Method[] = form.email.trim() ? [{ id: 'email-1', label: form.emailLabel, value: form.email.trim(), isPrimary: true }] : []
    const phones: Method[] = form.phone.trim() ? [{ id: 'phone-1', label: form.phoneLabel, value: form.phone.trim(), isPrimary: true, whatsapp: form.whatsapp }] : []
    if (!emails.length && !phones.length) { setError('Add at least one email address or telephone number.'); setSaving(false); return }
    try {
      const response = await fetch(`/api/admin/clients/${encodeURIComponent(clientId)}/contacts`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: form.name, jobTitle: form.jobTitle, department: form.department, emails, phones, preferredChannel: form.preferredChannel, isPrimaryContact: form.isPrimaryContact, notes: form.notes }) })
      const payload = await response.json() as { contact?: Contact; error?: string }
      if (!response.ok || !payload.contact) throw new Error(payload.error ?? 'Contact could not be saved.')
      setContacts((items) => [...items, payload.contact!]); setForm(blank); setShowForm(false); setNotice('Contact added to this organisation.')
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Contact could not be saved.') }
    finally { setSaving(false) }
  }
  return <section className={styles.panel}>
    <header className={styles.header}><div><span>PEOPLE & COMMUNICATION</span><h2>Organisation contacts</h2><p>Keep management, accounts, project and general contacts under this client.</p></div><Button size="sm" onClick={() => setShowForm((value) => !value)}><Plus data-icon="inline-start" />Add contact</Button></header>
    {error && <div className={styles.error}><AlertCircle />{error}</div>}{notice && <p className={styles.notice}>{notice}</p>}
    {showForm && <form className={styles.form} onSubmit={create}>
      <div className={styles.formGrid}>
        <label>Name *<input required minLength={2} maxLength={120} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></label>
        <label>Job title<input value={form.jobTitle} onChange={(e) => setForm({ ...form, jobTitle: e.target.value })} /></label>
        <label>Department / function<input placeholder="Management, Accounts, IT…" value={form.department} onChange={(e) => setForm({ ...form, department: e.target.value })} /></label>
        <label>Email address<input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></label>
        <label>Email label<input value={form.emailLabel} onChange={(e) => setForm({ ...form, emailLabel: e.target.value })} /></label>
        <label>Telephone<input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></label>
        <label>Phone label<input value={form.phoneLabel} onChange={(e) => setForm({ ...form, phoneLabel: e.target.value })} /></label>
        <label>Preferred channel<select value={form.preferredChannel} onChange={(e) => setForm({ ...form, preferredChannel: e.target.value })}><option value="email">Email</option><option value="phone">Phone</option><option value="whatsapp">WhatsApp</option></select></label>
        <label className={styles.check}><input type="checkbox" checked={form.whatsapp} onChange={(e) => setForm({ ...form, whatsapp: e.target.checked })} />This number is on WhatsApp</label>
        <label className={styles.check}><input type="checkbox" checked={form.isPrimaryContact} onChange={(e) => setForm({ ...form, isPrimaryContact: e.target.checked })} />Primary organisation contact</label>
        <label className={styles.wide}>Internal notes<textarea rows={2} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></label>
      </div>
      <div className={styles.actions}><Button type="button" variant="outline" onClick={() => setShowForm(false)}>Cancel</Button><Button type="submit" disabled={saving}>{saving ? 'Saving…' : 'Save contact'}</Button></div>
    </form>}
    <div className={styles.list}>{loading ? <p className={styles.empty}><RefreshCw />Loading contacts…</p> : contacts.length ? contacts.map((contact) => <article className={styles.contact} key={contact.id}><span className={styles.avatar}><UserRound /></span><div className={styles.info}><strong>{contact.name}{contact.isPrimaryContact && <em>Primary</em>}</strong><span>{[contact.jobTitle, contact.department].filter(Boolean).join(' · ') || 'Organisation contact'}</span><div className={styles.methods}>{contact.emails.map((item) => <a key={item.id} href={`mailto:${item.value}`}><Mail />{item.value} <small>{item.label}</small></a>)}{contact.phones.map((item) => <a key={item.id} href={`tel:${item.value}`}><Phone />{item.value} <small>{item.label}{item.whatsapp ? ' · WhatsApp' : ''}</small></a>)}</div>{contact.notes && <p>{contact.notes}</p>}</div></article>) : <p className={styles.empty}><UserRound />No additional contacts have been added yet.</p>}</div>
  </section>
}
