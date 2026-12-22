'use client'

import { useState, type FormEvent } from 'react'
import { AlertCircle, Plus, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import styles from './admin-lead-create.module.css'

export function AdminLeadCreate({ onCreated }: { onCreated?: () => void }) {
  const [open, setOpen] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [form, setForm] = useState({ name: '', organisation: '', primaryEmail: '', telephone: '', country: '', service: '', source: 'referral', budget: '', timeline: '', message: '', nextFollowUpAt: '' })
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setSaving(true); setError('')
    try {
      const response = await fetch('/api/admin/leads', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(form) })
      const payload = await response.json() as { error?: string; lead?: { reference: string } }
      if (!response.ok) throw new Error(payload.error ?? 'Lead could not be created.')
      setForm({ name: '', organisation: '', primaryEmail: '', telephone: '', country: '', service: '', source: 'referral', budget: '', timeline: '', message: '', nextFollowUpAt: '' })
      setOpen(false); onCreated?.()
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Lead could not be created.') }
    finally { setSaving(false) }
  }
  return <div className={styles.wrap}>
    <Button type="button" onClick={() => setOpen((value) => !value)}><Plus data-icon="inline-start" />Add lead manually</Button>
    {open && <div className={styles.backdrop} role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setOpen(false) }}>
      <section className={styles.dialog} role="dialog" aria-modal="true" aria-labelledby="lead-create-title">
        <header><div><span>CRM / NEW OPPORTUNITY</span><h2 id="lead-create-title">Add a lead</h2><p>Record a prospect from a referral, call, WhatsApp conversation or another source.</p></div><button type="button" aria-label="Close" onClick={() => setOpen(false)}><X /></button></header>
        {error && <div className={styles.error}><AlertCircle />{error}</div>}
        <form onSubmit={submit}>
          <div className={styles.grid}>
            <label>Contact person *<input required minLength={2} maxLength={120} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></label>
            <label>Organisation<input value={form.organisation} onChange={(e) => setForm({ ...form, organisation: e.target.value })} /></label>
            <label>Email address<input type="email" value={form.primaryEmail} onChange={(e) => setForm({ ...form, primaryEmail: e.target.value })} /></label>
            <label>Telephone / WhatsApp<input value={form.telephone} onChange={(e) => setForm({ ...form, telephone: e.target.value })} /></label>
            <label>Country<input value={form.country} onChange={(e) => setForm({ ...form, country: e.target.value })} /></label>
            <label>Service of interest<input placeholder="Website, automation, branding…" value={form.service} onChange={(e) => setForm({ ...form, service: e.target.value })} /></label>
            <label>Lead source<select value={form.source} onChange={(e) => setForm({ ...form, source: e.target.value })}><option value="referral">Referral</option><option value="phone">Phone call</option><option value="whatsapp">WhatsApp</option><option value="walk_in">Walk-in</option><option value="social">Social media</option><option value="email">Email</option><option value="event">Event</option><option value="other">Other</option></select></label>
            <label>Budget / value<input placeholder="Optional" value={form.budget} onChange={(e) => setForm({ ...form, budget: e.target.value })} /></label>
            <label>Expected timeline<input placeholder="e.g. January 2027" value={form.timeline} onChange={(e) => setForm({ ...form, timeline: e.target.value })} /></label>
            <label>Next follow-up<input type="date" value={form.nextFollowUpAt} onChange={(e) => setForm({ ...form, nextFollowUpAt: e.target.value })} /></label>
            <label className={styles.full}>Notes / conversation summary<textarea rows={3} value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} /></label>
          </div>
          <footer><Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancel</Button><Button type="submit" disabled={saving}>{saving ? 'Saving…' : 'Create lead'}</Button></footer>
        </form>
      </section>
    </div>}
  </div>
}
