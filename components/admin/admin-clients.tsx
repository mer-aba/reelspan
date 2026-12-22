'use client'

import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import Link from 'next/link'
import { AlertCircle, ArrowUpRight, LoaderCircle, Plus, RefreshCw, Search, Users } from 'lucide-react'
import { Button } from '@/components/ui/button'
import styles from './admin-clients.module.css'

type Client = { id: string; reference: string; name: string; organisation: string; email: string; telephone: string; country: string; website: string; notes: string; status: 'active' | 'onboarding' | 'inactive'; createdAt: string | null }
const blank = { organisation: '', legalName: '', organisationType: 'company', registrationNumber: '', taxId: '', country: 'Uganda', website: '', billingEmail: '', billingAddress: '', name: '', jobTitle: '', department: '', contactRole: 'management', email: '', telephone: '', preferredChannel: 'email', whatsapp: false, isBillingContact: true, invoicePriority: 1, notes: '' }
const statusLabel = (value: Client['status']) => value === 'onboarding' ? 'Onboarding' : value === 'inactive' ? 'Inactive' : 'Active'

export function AdminClients() {
  const [clients, setClients] = useState<Client[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState('all')
  const [showForm, setShowForm] = useState(false)
  const [form, setForm] = useState(blank)
  const [saving, setSaving] = useState(false)
  const [notice, setNotice] = useState('')

  const load = useCallback(async () => {
    setLoading(true); setError('')
    try {
      const response = await fetch('/api/admin/clients', { cache: 'no-store' })
      const payload = await response.json() as { clients?: Client[]; error?: string }
      if (!response.ok) throw new Error(payload.error ?? 'Could not load clients.')
      setClients(Array.isArray(payload.clients) ? payload.clients : [])
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Could not load clients.') }
    finally { setLoading(false) }
  }, [])
  useEffect(() => { void load() }, [load])

  const filtered = useMemo(() => {
    const term = query.trim().toLowerCase()
    return clients.filter((client) => (filter === 'all' || client.status === filter) && (!term || [client.reference, client.name, client.organisation, client.email, client.telephone, client.country].join(' ').toLowerCase().includes(term)))
  }, [clients, query, filter])

  async function createClient(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setSaving(true); setError(''); setNotice('')
    try {
      const response = await fetch('/api/admin/clients', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(form) })
      const payload = await response.json() as { error?: string; client?: Client }
      if (!response.ok) throw new Error(payload.error ?? 'Client could not be created.')
      setForm(blank); setShowForm(false); setNotice('Organisation and first representative created.'); await load()
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Client could not be created.') }
    finally { setSaving(false) }
  }

  return (
    <div className={styles.module}>
      <div className={styles.summary}>
        <div><span>CLIENT ORGANISATIONS</span><strong>{loading ? '—' : clients.length}</strong><small>Organisation and individual accounts</small></div>
        <div><span>ACTIVE</span><strong>{clients.filter((client) => client.status === 'active').length}</strong><small>Current client relationships</small></div>
        <div><span>ONBOARDING</span><strong>{clients.filter((client) => client.status === 'onboarding').length}</strong><small>Recently converted or starting</small></div>
      </div>
      <div className={styles.toolbar}>
        <label className={styles.search}><Search aria-hidden="true" /><span className="sr-only">Search clients</span><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search organisation, representative, email or reference" /></label>
        <select aria-label="Filter clients by status" value={filter} onChange={(event) => setFilter(event.target.value)}><option value="all">All statuses</option><option value="active">Active</option><option value="onboarding">Onboarding</option><option value="inactive">Inactive</option></select>
        <Button type="button" variant="outline" onClick={() => void load()} disabled={loading}>{loading ? <LoaderCircle data-icon="inline-start" /> : <RefreshCw data-icon="inline-start" />}Refresh</Button>
        <Button type="button" onClick={() => { setShowForm((value) => !value); setNotice('') }}><Plus data-icon="inline-start" />Add organisation</Button>
      </div>
      {error && <div className={styles.error} role="alert"><AlertCircle />{error}</div>}
      {notice && <div className={styles.notice} role="status">{notice}</div>}
      {showForm && <form className={styles.form} onSubmit={createClient}>
        <div className={styles.formHeading}><div><span>NEW CLIENT ACCOUNT</span><h2>Organisation onboarding</h2><p>Create the organisation and its first representative together. Add other contacts from the organisation profile.</p></div><Button type="button" variant="ghost" onClick={() => setShowForm(false)}>Cancel</Button></div>
        <div className={styles.formGrid}>
          <label>Organisation / trading name *<input required minLength={2} maxLength={160} value={form.organisation} onChange={(e) => setForm({ ...form, organisation: e.target.value })} /></label>
          <label>Organisation type<select value={form.organisationType} onChange={(e) => setForm({ ...form, organisationType: e.target.value })}><option value="company">Company / Limited</option><option value="ngo">NGO / Non-profit</option><option value="government">Government / Institution</option><option value="sole_trader">Sole trader</option><option value="individual">Individual</option><option value="other">Other</option></select></label>
          <label>Registered legal name<input value={form.legalName} onChange={(e) => setForm({ ...form, legalName: e.target.value })} /></label>
          <label>Country<input value={form.country} onChange={(e) => setForm({ ...form, country: e.target.value })} /></label>
          <label>Registration number<input value={form.registrationNumber} onChange={(e) => setForm({ ...form, registrationNumber: e.target.value })} /></label>
          <label>TIN / Tax ID<input value={form.taxId} onChange={(e) => setForm({ ...form, taxId: e.target.value })} /></label>
          <label>Organisation website<input type="url" placeholder="https://" value={form.website} onChange={(e) => setForm({ ...form, website: e.target.value })} /></label>
          <label>Billing email<input type="email" placeholder="accounts@organisation.com" value={form.billingEmail} onChange={(e) => setForm({ ...form, billingEmail: e.target.value })} /></label>
          <label className={styles.wide}>Billing address<textarea rows={2} value={form.billingAddress} onChange={(e) => setForm({ ...form, billingAddress: e.target.value })} /></label>
          <div className={styles.wide}><strong>First organisation representative</strong></div>
          <label>Full name *<input required minLength={2} maxLength={120} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></label>
          <label>Job title<input placeholder="Managing Director, Accountant…" value={form.jobTitle} onChange={(e) => setForm({ ...form, jobTitle: e.target.value })} /></label>
          <label>Department<input placeholder="Management, Accounts, Procurement…" value={form.department} onChange={(e) => setForm({ ...form, department: e.target.value })} /></label>
          <label>Representative role<select value={form.contactRole} onChange={(e) => setForm({ ...form, contactRole: e.target.value })}><option value="director">Director / authorised signatory</option><option value="management">Management</option><option value="accounts">Accounts / Finance</option><option value="procurement">Procurement</option><option value="project">Project representative</option><option value="general">General contact</option></select></label>
          <label>Work email *<input required type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></label>
          <label>Telephone / WhatsApp<input value={form.telephone} onChange={(e) => setForm({ ...form, telephone: e.target.value })} /></label>
          <label>Preferred channel<select value={form.preferredChannel} onChange={(e) => setForm({ ...form, preferredChannel: e.target.value })}><option value="email">Email</option><option value="phone">Phone</option><option value="whatsapp">WhatsApp</option></select></label>
          <label>Invoice priority (1 = highest)<input type="number" min="1" max="10" value={form.invoicePriority} onChange={(e) => setForm({ ...form, invoicePriority: Number(e.target.value) })} /></label>
          <label className={styles.wide}>Internal notes<textarea rows={3} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></label>
        </div>
        <div className={styles.formActions}><Button type="submit" disabled={saving}>{saving ? 'Creating…' : 'Create organisation'}</Button></div>
      </form>}
      <section className={styles.tablePanel} aria-label="Client directory">
        <div className={styles.tableMeta}><span>{loading ? 'Loading clients…' : `${filtered.length} of ${clients.length} organisations`}</span><span>Latest 250 records</span></div>
        <div className={styles.tableScroll}><table><thead><tr><th>Organisation</th><th>Primary representative</th><th>Telephone</th><th>Status</th><th>Added</th><th /></tr></thead><tbody>
          {filtered.map((client) => <tr key={client.id}><td><Link href={`/admin/clients/${encodeURIComponent(client.id)}`} className={styles.clientLink}><strong>{client.organisation || client.name}</strong><span>{client.reference}</span></Link></td><td><strong>{client.name}</strong><a href={`mailto:${client.email}`}>{client.email}</a></td><td>{client.telephone || '—'}</td><td><span className={styles.status} data-status={client.status}>{statusLabel(client.status)}</span></td><td>{client.createdAt ? new Intl.DateTimeFormat('en-UG', { dateStyle: 'medium' }).format(new Date(client.createdAt)) : '—'}</td><td><Link className={styles.view} href={`/admin/clients/${encodeURIComponent(client.id)}`} aria-label={`View ${client.organisation || client.name}`}><ArrowUpRight /></Link></td></tr>)}
          {!loading && filtered.length === 0 && <tr><td colSpan={6}><div className={styles.empty}><Users /><strong>{clients.length ? 'No matching organisations' : 'Your client directory is empty'}</strong><span>{clients.length ? 'Try another search or status filter.' : 'Add an organisation manually or convert a confirmed lead into a client account.'}</span></div></td></tr>}
        </tbody></table></div>
      </section>
    </div>
  )
}
