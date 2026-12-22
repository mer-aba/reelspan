'use client'

import { useEffect, useState, type FormEvent } from 'react'
import Link from 'next/link'
import { ArrowLeft, AlertCircle, CheckCircle2, LoaderCircle, Save } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { AdminClientContacts } from './admin-client-contacts'
import { AdminClientSummary } from './admin-client-summary'
import styles from './admin-client-detail.module.css'

type Client = { id: string; reference: string; name: string; organisation: string; email: string; telephone: string; country: string; website: string; legalName: string; organisationType: string; registrationNumber: string; taxId: string; billingEmail: string; billingAddress: string; notes: string; status: 'active' | 'onboarding' | 'inactive'; sourceEnquiryId: string | null; sourceEnquiryReference: string | null; createdAt: string | null; updatedAt: string | null }
type Fields = Pick<Client, 'name' | 'organisation' | 'email' | 'telephone' | 'country' | 'website' | 'legalName' | 'organisationType' | 'registrationNumber' | 'taxId' | 'billingEmail' | 'billingAddress' | 'notes'>
const emptyFields: Fields = { name: '', organisation: '', email: '', telephone: '', country: '', website: '', legalName: '', organisationType: 'company', registrationNumber: '', taxId: '', billingEmail: '', billingAddress: '', notes: '' }

export function AdminClientDetail({ id }: { id: string }) {
  const [client, setClient] = useState<Client | null>(null)
  const [fields, setFields] = useState<Fields>(emptyFields)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  async function load() {
    setLoading(true); setError('')
    try {
      const response = await fetch(`/api/admin/clients/${encodeURIComponent(id)}`, { cache: 'no-store' })
      const payload = await response.json() as { client?: Client; error?: string }
      if (!response.ok || !payload.client) throw new Error(payload.error ?? 'Unable to load client.')
      setClient(payload.client)
      setFields({ name: payload.client.name, organisation: payload.client.organisation, email: payload.client.email, telephone: payload.client.telephone, country: payload.client.country, website: payload.client.website, legalName: payload.client.legalName, organisationType: payload.client.organisationType, registrationNumber: payload.client.registrationNumber, taxId: payload.client.taxId, billingEmail: payload.client.billingEmail, billingAddress: payload.client.billingAddress, notes: payload.client.notes })
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to load client.') }
    finally { setLoading(false) }
  }
  useEffect(() => { void load() }, [id])

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (!client) return
    setSaving(true); setError(''); setNotice('')
    try {
      const response = await fetch(`/api/admin/clients/${encodeURIComponent(id)}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(fields) })
      const payload = await response.json() as { client?: Client; error?: string }
      if (!response.ok || !payload.client) throw new Error(payload.error ?? 'Changes could not be saved.')
      setClient(payload.client); setNotice('Client details saved.')
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Changes could not be saved.') }
    finally { setSaving(false) }
  }

  async function setStatus(status: Client['status']) {
    if (!client || status === client.status) return
    setSaving(true); setError(''); setNotice('')
    try {
      const response = await fetch(`/api/admin/clients/${encodeURIComponent(id)}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ status }) })
      const payload = await response.json() as { client?: Client; error?: string }
      if (!response.ok || !payload.client) throw new Error(payload.error ?? 'Status could not be updated.')
      setClient(payload.client); setNotice('Client status updated.')
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Status could not be updated.') }
    finally { setSaving(false) }
  }

  if (loading) return <div className={styles.state}><LoaderCircle className={styles.spin} /><strong>Loading client record…</strong></div>
  if (!client) return <div className={styles.state}><AlertCircle /><strong>Client record unavailable</strong><span>{error}</span><Button variant="outline" onClick={() => void load()}>Try again</Button><Link href="/admin/clients">Back to clients</Link></div>

  return <div className={styles.page}>
    <Link href="/admin/clients" className={styles.back}><ArrowLeft />Back to clients</Link>
    <header className={styles.header}><div><span>CLIENT PROFILE · {client.reference}</span><h1>{client.organisation || client.name}</h1><p>{client.name}{client.organisation ? ` · ${client.organisation}` : ''}</p></div><label className={styles.status}>CLIENT STATUS<select value={client.status} disabled={saving} onChange={(event) => void setStatus(event.target.value as Client['status'])}><option value="active">Active</option><option value="onboarding">Onboarding</option><option value="inactive">Inactive</option></select></label></header>
    {error && <div className={styles.error}><AlertCircle />{error}</div>}{notice && <div className={styles.notice}><CheckCircle2 />{notice}</div>}
    <div className={styles.grid}>
      <form className={styles.card} onSubmit={save}><div className={styles.cardHead}><div><span>CLIENT INFORMATION</span><h2>Contact details</h2></div><Button type="submit" disabled={saving}>{saving ? 'Saving…' : <><Save data-icon="inline-start" />Save changes</>}</Button></div>
        <div className={styles.fields}>
          <label>Contact name *<input required minLength={2} maxLength={120} value={fields.name} onChange={(e) => setFields({ ...fields, name: e.target.value })} /></label>
          <label>Organisation / trading name<input value={fields.organisation} onChange={(e) => setFields({ ...fields, organisation: e.target.value })} /></label>
          <label>Email address *<input required type="email" value={fields.email} onChange={(e) => setFields({ ...fields, email: e.target.value })} /></label>
          <label>Legal registered name<input value={fields.legalName} onChange={(e) => setFields({ ...fields, legalName: e.target.value })} /></label>
          <label>Organisation type<input value={fields.organisationType} onChange={(e) => setFields({ ...fields, organisationType: e.target.value })} /></label>
          <label>Registration number<input value={fields.registrationNumber} onChange={(e) => setFields({ ...fields, registrationNumber: e.target.value })} /></label>
          <label>TIN / Tax ID<input value={fields.taxId} onChange={(e) => setFields({ ...fields, taxId: e.target.value })} /></label>
          <label>Telephone<input value={fields.telephone} onChange={(e) => setFields({ ...fields, telephone: e.target.value })} /></label>
          <label>Country<input value={fields.country} onChange={(e) => setFields({ ...fields, country: e.target.value })} /></label>
          <label>Website<input type="url" placeholder="https://" value={fields.website} onChange={(e) => setFields({ ...fields, website: e.target.value })} /></label>
          <label>Billing email<input type="email" value={fields.billingEmail} onChange={(e) => setFields({ ...fields, billingEmail: e.target.value })} /></label>
          <label className={styles.wide}>Billing address<textarea rows={2} value={fields.billingAddress} onChange={(e) => setFields({ ...fields, billingAddress: e.target.value })} /></label>
          <label className={styles.wide}>Internal notes<textarea rows={5} value={fields.notes} onChange={(e) => setFields({ ...fields, notes: e.target.value })} /></label>
        </div>
      </form>
      <aside className={styles.card}><span className={styles.eyebrow}>RELATIONSHIP RECORD</span><div className={styles.meta}><span>Client reference</span><strong>{client.reference}</strong></div><div className={styles.meta}><span>Created</span><strong>{client.createdAt ? new Intl.DateTimeFormat('en-UG', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(client.createdAt)) : '—'}</strong></div><div className={styles.meta}><span>Last updated</span><strong>{client.updatedAt ? new Intl.DateTimeFormat('en-UG', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(client.updatedAt)) : '—'}</strong></div>{client.sourceEnquiryId && <div className={styles.meta}><span>Converted from enquiry</span><Link href={`/admin/enquiries/${encodeURIComponent(client.sourceEnquiryId)}`}>{client.sourceEnquiryReference || 'Open source enquiry'}</Link></div>}<div className={styles.actions}><a href={`mailto:${client.email}`}>Email client</a>{client.telephone && <a href={`tel:${client.telephone}`}>Call client</a>}</div><p className={styles.note}>Client records are private to authorised team members. Project, quotation and invoice history will be linked as those modules become operational.</p></aside>
    </div>
    <AdminClientSummary clientId={id} />
    <AdminClientContacts clientId={id} />
  </div>
}
