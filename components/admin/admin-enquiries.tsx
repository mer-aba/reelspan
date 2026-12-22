'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { AlertCircle, ArrowUpRight, LoaderCircle, RefreshCw, Search } from 'lucide-react'
import { Button } from '@/components/ui/button'
import styles from './admin-enquiries.module.css'

type EnquiryStatus = 'new' | 'under_review' | 'awaiting_information' | 'preparing_quotation' | 'quotation_sent' | 'converted' | 'closed'
type Enquiry = {
  id: string
  reference: string
  type: 'contact' | 'project'
  name: string
  email: string
  organisation: string
  telephone: string
  topic: string
  subject: string
  service: string
  description: string
  objective: string
  budget: string
  timeline: string
  country: string
  website: string
  message: string
  status: EnquiryStatus
  createdAt: string | null
}

const statusOptions: { value: EnquiryStatus; label: string }[] = [
  { value: 'new', label: 'New' },
  { value: 'under_review', label: 'Under review' },
  { value: 'awaiting_information', label: 'Awaiting information' },
  { value: 'preparing_quotation', label: 'Preparing quotation' },
  { value: 'quotation_sent', label: 'Quotation sent' },
  { value: 'converted', label: 'Converted' },
  { value: 'closed', label: 'Closed' },
]

function formatDate(value: string | null) {
  if (!value) return 'Date unavailable'
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? 'Date unavailable' : new Intl.DateTimeFormat('en-UG', { dateStyle: 'medium', timeStyle: 'short' }).format(date)
}

function safeWebsite(value: string) {\n  try {\n    const url = new URL(value)\n    return url.protocol === 'http:' || url.protocol === 'https:' ? url.toString() : null\n  } catch { return null }\n}\n\nfunction statusLabel(value: EnquiryStatus) {
  return statusOptions.find((option) => option.value === value)?.label ?? 'New'
}

export function AdminEnquiries() {
  const [items, setItems] = useState<Enquiry[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [query, setQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [savingId, setSavingId] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const response = await fetch('/api/admin/enquiries', { cache: 'no-store' })
      const payload = await response.json() as { enquiries?: Enquiry[]; error?: string }
      if (!response.ok) throw new Error(payload.error ?? 'Could not load enquiries.')
      setItems(Array.isArray(payload.enquiries) ? payload.enquiries : [])
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not load enquiries.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { void load() }, [load])

  const filtered = useMemo(() => {
    const term = query.trim().toLowerCase()
    return items.filter((item) => {
      const matchesStatus = statusFilter === 'all' || item.status === statusFilter
      const searchable = [item.reference, item.name, item.email, item.organisation, item.service, item.topic, item.subject].join(' ').toLowerCase()
      return matchesStatus && (!term || searchable.includes(term))
    })
  }, [items, query, statusFilter])

  const selected = items.find((item) => item.id === selectedId) ?? null

  async function updateStatus(item: Enquiry, status: EnquiryStatus) {
    if (status === item.status) return
    setSavingId(item.id)
    setError('')
    try {
      const response = await fetch('/api/admin/enquiries', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: item.id, status }),
      })
      const payload = await response.json() as { error?: string }
      if (!response.ok) throw new Error(payload.error ?? 'Status update failed.')
      setItems((current) => current.map((entry) => entry.id === item.id ? { ...entry, status } : entry))
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Status update failed.')
    } finally {
      setSavingId(null)
    }
  }

  return (
    <div className={styles.module}>
      <div className={styles.toolbar}>
        <label className={styles.search}>
          <Search aria-hidden="true" />
          <span className="sr-only">Search enquiries</span>
          <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search name, email, service or reference" />
        </label>
        <select className={styles.filter} aria-label="Filter enquiries by status" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
          <option value="all">All statuses</option>
          {statusOptions.map((option) => <option value={option.value} key={option.value}>{option.label}</option>)}
        </select>
        <Button type="button" variant="outline" onClick={() => void load()} disabled={loading}>
          {loading ? <LoaderCircle data-icon="inline-start" className={styles.spin} /> : <RefreshCw data-icon="inline-start" />}
          Refresh
        </Button>
      </div>

      {error && <div className={styles.error} role="alert"><AlertCircle aria-hidden="true" />{error}</div>}

      <div className={styles.contentGrid}>
        <section className={styles.tablePanel} aria-label="Enquiry records">
          <div className={styles.tableMeta}>
            <span>{loading ? 'Loading enquiries…' : `${filtered.length} of ${items.length} enquiries`}</span>
            <span>Latest 100 records</span>
          </div>
          <div className={styles.tableScroll}>
            <table>
              <thead><tr><th>Enquiry</th><th>Contact</th><th>Type</th><th>Status</th><th>Received</th></tr></thead>
              <tbody>
                {filtered.map((item) => (
                  <tr key={item.id} className={selectedId === item.id ? styles.selectedRow : undefined}>
                    <td><button type="button" className={styles.recordButton} onClick={() => setSelectedId(item.id)}><strong>{item.name}</strong><span>{item.reference}</span></button></td>
                    <td><a className={styles.contactLink} href={`mailto:${encodeURIComponent(item.email)}`}>{item.email}</a><span className={styles.secondary}>{item.organisation || '—'}</span></td>
                    <td><span className={styles.typeTag}>{item.type === 'project' ? 'Project' : 'Contact'}</span></td>
                    <td><select aria-label={`Status for ${item.name}`} className={styles.statusSelect} value={item.status} disabled={savingId === item.id} onChange={(event) => void updateStatus(item, event.target.value as EnquiryStatus)}>{statusOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}</select>{savingId === item.id && <span className={styles.saving}>Saving…</span>}</td>
                    <td className={styles.dateCell}>{formatDate(item.createdAt)}</td>
                  </tr>
                ))}
                {!loading && filtered.length === 0 && <tr><td colSpan={5}><div className={styles.empty}><AlertCircle aria-hidden="true" /><strong>{items.length ? 'No matching enquiries' : 'Your enquiry inbox is empty'}</strong><span>{items.length ? 'Try another search term or status filter.' : 'New Contact and Start a Project submissions will appear here.'}</span></div></td></tr>}
              </tbody>
            </table>
          </div>
        </section>

        <aside className={styles.detailPanel} aria-label="Enquiry details">
          {selected ? (
            <>
              <div className={styles.detailTop}><div><p className={styles.eyebrow}>ENQUIRY DETAILS</p><h2>{selected.name}</h2><span>{selected.reference}</span></div><button type="button" className={styles.closeDetail} onClick={() => setSelectedId(null)} aria-label="Close enquiry details">×</button></div>
              <span className={styles.detailStatus}>{statusLabel(selected.status)}</span>
              <div className={styles.detailFields}>
                <div><span>Email</span><a href={`mailto:${encodeURIComponent(selected.email)}`}>{selected.email}</a></div>
                {selected.telephone && <div><span>Telephone</span><a href={`tel:${encodeURIComponent(selected.telephone)}`}>{selected.telephone}</a></div>}
                {selected.organisation && <div><span>Organisation</span><strong>{selected.organisation}</strong></div>}
                <div><span>Received</span><strong>{formatDate(selected.createdAt)}</strong></div>
                {selected.service && <div><span>Service</span><strong>{selected.service}</strong></div>}
                {selected.topic && <div><span>Topic</span><strong>{selected.topic}</strong></div>}
                {selected.budget && <div><span>Budget</span><strong>{selected.budget}</strong></div>}
                {selected.timeline && <div><span>Timeline</span><strong>{selected.timeline}</strong></div>}
                {selected.country && <div><span>Country</span><strong>{selected.country}</strong></div>}
                {safeWebsite(selected.website) && <div><span>Website</span><a href={safeWebsite(selected.website) ?? undefined} target="_blank" rel="noreferrer">Open website <ArrowUpRight aria-hidden="true" /></a></div>}
              </div>
              {(selected.subject || selected.description || selected.message || selected.objective) && <div className={styles.messageBlock}><span>{selected.subject || 'Enquiry message'}</span><p>{selected.message || selected.description || selected.objective}</p></div>}
              <label className={styles.detailStatusField}>Update status<select value={selected.status} disabled={savingId === selected.id} onChange={(event) => void updateStatus(selected, event.target.value as EnquiryStatus)}>{statusOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}</select></label>
            </>
          ) : (
            <div className={styles.detailEmpty}><span>SELECT AN ENQUIRY</span><strong>Review the details</strong><p>Choose a record from the inbox to view its message and contact information.</p></div>
          )}
        </aside>
      </div>
    </div>
  )
}
