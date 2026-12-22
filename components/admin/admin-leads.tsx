'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { AlertCircle, ArrowUpRight, LoaderCircle, RefreshCw, Search, Target } from 'lucide-react'
import { Button } from '@/components/ui/button'
import styles from './admin-leads.module.css'

type Stage = 'new' | 'contacted' | 'qualified' | 'proposal_in_progress' | 'proposal_sent' | 'negotiation' | 'won' | 'lost' | 'nurturing'
type Lead = { id: string; reference: string; name: string; organisation: string; primaryEmail: string; telephone: string; source: string; sourceType: string; service: string; budget: string; timeline: string; stage: Stage; nextFollowUpAt: string | null; lostReason: string; clientId: string | null; clientReference: string | null; createdAt: string | null }
type DuplicatePair = { first: { id: string; reference: string; name: string; organisation: string; primaryEmail: string; telephone: string; stage: string; ownerUid: string | null; clientId: string | null; createdAt: string | null }; second: { id: string; reference: string; name: string; organisation: string; primaryEmail: string; telephone: string; stage: string; ownerUid: string | null; clientId: string | null; createdAt: string | null }; score: number; reasons: string[] }
const stages: { value: Stage; label: string }[] = [
  { value: 'new', label: 'New' }, { value: 'contacted', label: 'Contacted' }, { value: 'qualified', label: 'Qualified' },
  { value: 'proposal_in_progress', label: 'Proposal in progress' }, { value: 'proposal_sent', label: 'Proposal sent' },
  { value: 'negotiation', label: 'Negotiation' }, { value: 'won', label: 'Won' }, { value: 'lost', label: 'Lost' }, { value: 'nurturing', label: 'Nurturing' },
]
const label = (stage: Stage) => stages.find((item) => item.value === stage)?.label ?? 'New'
const sourceLabels: Record<string, string> = { manual: 'Manual entry', referral: 'Referral', phone: 'Phone call', whatsapp: 'WhatsApp', walk_in: 'Walk-in', social: 'Social media', email: 'Email', event: 'Event', other: 'Other' }

export function AdminLeads() {
  const [leads, setLeads] = useState<Lead[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState('all')
  const [saving, setSaving] = useState<string | null>(null)
  const [backfilling, setBackfilling] = useState(false)
  const [notice, setNotice] = useState('')
  const [duplicatePairs, setDuplicatePairs] = useState<DuplicatePair[]>([])
  const [duplicatesScanned, setDuplicatesScanned] = useState<number | null>(null)
  const [checkingDuplicates, setCheckingDuplicates] = useState(false)
  const [selectedPair, setSelectedPair] = useState<DuplicatePair | null>(null)
  const [primaryId, setPrimaryId] = useState('')
  const [merging, setMerging] = useState(false)
  const router = useRouter()

  const load = useCallback(async () => {
    setLoading(true); setError('')
    try {
      const response = await fetch('/api/admin/leads', { cache: 'no-store' })
      const payload = await response.json() as { leads?: Lead[]; error?: string }
      if (!response.ok) throw new Error(payload.error ?? 'Could not load leads.')
      setLeads(Array.isArray(payload.leads) ? payload.leads : [])
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Could not load leads.') }
    finally { setLoading(false) }
  }, [])
  useEffect(() => { void load() }, [load])

  const filtered = useMemo(() => {
    const term = query.trim().toLowerCase()
    return leads.filter((lead) => (filter === 'all' || lead.stage === filter) && (!term || [lead.reference, lead.name, lead.organisation, lead.primaryEmail, lead.service].join(' ').toLowerCase().includes(term)))
  }, [leads, query, filter])

  async function reconcileHistory() {
    setBackfilling(true); setError(''); setNotice('')
    try {
      const response = await fetch('/api/admin/leads/backfill', { method: 'POST' })
      const payload = await response.json() as { created?: number; linked?: number; skipped?: number; scanned?: number; error?: string }
      if (!response.ok) throw new Error(payload.error ?? 'Historical enquiries could not be reconciled.')
      setNotice(`Historical enquiries checked: ${payload.scanned ?? 0} scanned, ${payload.created ?? 0} leads created, ${payload.linked ?? 0} linked to existing leads.`)
      await load()
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Historical enquiries could not be reconciled.') }
    finally { setBackfilling(false) }
  }

  async function reviewDuplicates() {
    setCheckingDuplicates(true); setError(''); setNotice('')
    try {
      const response = await fetch('/api/admin/leads/duplicates', { cache: 'no-store' })
      const payload = await response.json() as { pairs?: DuplicatePair[]; scanned?: number; error?: string }
      if (!response.ok) throw new Error(payload.error ?? 'Possible duplicates could not be checked.')
      setDuplicatePairs(Array.isArray(payload.pairs) ? payload.pairs : [])
      setDuplicatesScanned(payload.scanned ?? 0)
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Possible duplicates could not be checked.') }
    finally { setCheckingDuplicates(false) }
  }

  async function mergeSelected() {
    if (!selectedPair || !primaryId) return
    const sourceId = primaryId === selectedPair.first.id ? selectedPair.second.id : selectedPair.first.id
    setMerging(true); setError(''); setNotice('')
    try {
      const response = await fetch('/api/admin/leads/duplicates', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ primaryId, sourceIds: [sourceId] }) })
      const payload = await response.json() as { error?: string; merged?: number; copiedNotes?: number; copiedInteractions?: number; relinkedEnquiries?: number }
      if (!response.ok) throw new Error(payload.error ?? 'Lead records could not be merged.')
      setSelectedPair(null)
      setNotice('Merged ' + (payload.merged ?? 1) + ' duplicate record. Preserved ' + (payload.copiedNotes ?? 0) + ' notes, ' + (payload.copiedInteractions ?? 0) + ' interactions and relinked ' + (payload.relinkedEnquiries ?? 0) + ' enquiries.')
      await load()
      await reviewDuplicates()
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Lead records could not be merged.') }
    finally { setMerging(false) }
  }

  async function updateStage(id: string, stage: Stage) {
    const lead = leads.find((item) => item.id === id)
    if (!lead || lead.stage === stage) return
    let lostReason = lead.lostReason
    if (stage === 'lost' && !lostReason) {
      const reason = window.prompt('Why was this lead lost?')
      if (!reason?.trim()) return
      lostReason = reason.trim()
    }
    setSaving(id); setError(''); setNotice('')
    try {
      const response = await fetch('/api/admin/leads', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id, stage, ...(stage === 'lost' ? { lostReason } : {}) }) })
      const payload = await response.json() as { lead?: Lead; error?: string }
      if (!response.ok || !payload.lead) throw new Error(payload.error ?? 'Lead could not be updated.')
      setLeads((items) => items.map((item) => item.id === id ? payload.lead! : item))
      setNotice(`${lead.reference} moved to ${label(stage)}.`)
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Lead could not be updated.') }
    finally { setSaving(null) }
  }

  async function convertLead(id: string) {
    const lead = leads.find((item) => item.id === id)
    if (!lead || lead.stage !== 'won') return
    setSaving(id); setError(''); setNotice('')
    try {
      const response = await fetch(`/api/admin/leads/${encodeURIComponent(id)}/convert`, { method: 'POST' })
      const payload = await response.json() as { clientId?: string; reference?: string; error?: string }
      if (!response.ok || !payload.clientId) throw new Error(payload.error ?? 'Lead could not be converted.')
      setLeads((items) => items.map((item) => item.id === id ? { ...item, clientId: payload.clientId!, clientReference: payload.reference ?? null } : item))
      setNotice(`${lead.reference} converted to client ${payload.reference}.`)
      router.push(`/admin/clients/${encodeURIComponent(payload.clientId)}`)
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Lead could not be converted.') }
    finally { setSaving(null) }
  }

  const counts = stages.slice(0, 6).map((stage) => ({ ...stage, count: leads.filter((lead) => lead.stage === stage.value).length }))
  return <div className={styles.module}>
    <div className={styles.summary}>
      <div><span>OPEN LEADS</span><strong>{loading ? '—' : leads.filter((lead) => !['won', 'lost'].includes(lead.stage)).length}</strong><small>Active sales opportunities</small></div>
      <div><span>WON</span><strong>{loading ? '—' : leads.filter((lead) => lead.stage === 'won').length}</strong><small>Converted opportunities</small></div>
      <div><span>FOLLOW-UP DUE</span><strong>{loading ? '—' : leads.filter((lead) => lead.nextFollowUpAt && new Date(lead.nextFollowUpAt) < new Date()).length}</strong><small>Past-due follow-ups</small></div>
    </div>
    <div className={styles.pipeline}>{counts.map((stage) => <div key={stage.value}><span>{stage.label}</span><strong>{stage.count}</strong></div>)}</div>
    <div className={styles.toolbar}>
      <label className={styles.search}><Search /><span className="sr-only">Search leads</span><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search lead, organisation, email or service" /></label>
      <select aria-label="Filter leads by stage" value={filter} onChange={(event) => setFilter(event.target.value)}><option value="all">All stages</option>{stages.map((stage) => <option key={stage.value} value={stage.value}>{stage.label}</option>)}</select>
      <Button variant="outline" onClick={() => void reconcileHistory()} disabled={backfilling}>{backfilling ? <LoaderCircle data-icon="inline-start" /> : <RefreshCw data-icon="inline-start" />}Import old enquiries</Button>
      <Button variant="outline" onClick={() => void reviewDuplicates()} disabled={checkingDuplicates}>{checkingDuplicates ? "Checking…" : "Review duplicates"}</Button>
      <Button variant="outline" onClick={() => void load()} disabled={loading}>{loading ? <LoaderCircle data-icon="inline-start" /> : <RefreshCw data-icon="inline-start" />}Refresh</Button>
    </div>
    {error && <div className={styles.error} role="alert"><AlertCircle />{error}</div>}
    {notice && <div className={styles.notice} role="status">{notice}</div>}
    {duplicatesScanned !== null && <section className={styles.duplicatePanel}><header><div><strong>Possible duplicate records</strong><small>Compared {duplicatesScanned} recent active leads. Review each match before merging.</small></div><span>{duplicatePairs.length} matches</span></header>
      {duplicatePairs.length === 0 ? <p>No likely duplicate pairs found in the scanned leads.</p> : duplicatePairs.map(pair => <article key={pair.first.id + ':' + pair.second.id}>
        <div><strong>{pair.first.name} <small>{pair.first.reference}</small></strong><span>{pair.first.organisation || 'No organisation'} · {pair.first.primaryEmail || pair.first.telephone || 'No contact detail'}</span></div>
        <div className={styles.match}><strong>{pair.score}% match</strong><span>{pair.reasons.join(' · ')}</span></div>
        <div><strong>{pair.second.name} <small>{pair.second.reference}</small></strong><span>{pair.second.organisation || 'No organisation'} · {pair.second.primaryEmail || pair.second.telephone || 'No contact detail'}</span></div>
        <div className={styles.duplicateActions}><Link href={'/admin/leads/' + encodeURIComponent(pair.first.id)}>Open first</Link><Link href={'/admin/leads/' + encodeURIComponent(pair.second.id)}>Open second</Link><Button size="sm" variant="outline" onClick={() => { setSelectedPair(pair); setPrimaryId(pair.first.id) }}>Review merge</Button></div>
      </article>)}
    </section>}
    {selectedPair && <div className={styles.mergeBackdrop}><section className={styles.mergeDialog} role="dialog" aria-modal="true" aria-labelledby="merge-title"><span>SAFE RECORD MERGE</span><h2 id="merge-title">Choose the record to keep</h2><p>The other record will be marked as merged. Its notes, interactions, enquiry links and activity history will be transferred. The original record will not be deleted.</p>
      <label>Keep this lead<select value={primaryId} onChange={event => setPrimaryId(event.target.value)}><option value={selectedPair.first.id}>{selectedPair.first.name} · {selectedPair.first.reference}</option><option value={selectedPair.second.id}>{selectedPair.second.name} · {selectedPair.second.reference}</option></select></label>
      <footer><Button variant="outline" disabled={merging} onClick={() => setSelectedPair(null)}>Cancel</Button><Button disabled={merging || !primaryId} onClick={() => void mergeSelected()}>{merging ? 'Merging…' : 'Confirm merge'}</Button></footer>
    </section></div>}
    <section className={styles.tablePanel}><div className={styles.meta}><span>{loading ? 'Loading leads…' : `${filtered.length} of ${leads.length} leads`}</span><span>Website enquiries are added automatically</span></div>
      <div className={styles.scroll}><table><thead><tr><th>Lead</th><th>Interest</th><th>Source</th><th>Pipeline stage</th><th>Received</th><th /></tr></thead><tbody>
        {filtered.map((lead) => <tr key={lead.id} className={styles.clickableRow} tabIndex={0} aria-label={`Open lead ${lead.reference}`} onClick={() => router.push(`/admin/leads/${encodeURIComponent(lead.id)}`)} onKeyDown={(event) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); router.push(`/admin/leads/${encodeURIComponent(lead.id)}`) } }}><td><Link href={`/admin/leads/${encodeURIComponent(lead.id)}`} className={styles.leadLink} onClick={(event) => event.stopPropagation()}><strong>{lead.organisation || lead.name}</strong><span>{lead.reference}</span></Link><a href={`mailto:${lead.primaryEmail}`} onClick={(event) => event.stopPropagation()}>{lead.primaryEmail}</a></td><td>{lead.service || (lead.sourceType === 'project' ? 'Project enquiry' : 'General enquiry')}<small>{lead.budget ? `Budget: ${lead.budget}` : ''}</small></td><td>{lead.sourceType === 'project' ? 'Start a Project' : lead.sourceType === 'contact' ? 'Contact Us' : sourceLabels[lead.source] ?? lead.source}</td><td onClick={(event) => event.stopPropagation()}><select aria-label={`Change stage for ${lead.reference}`} value={lead.stage} disabled={saving === lead.id} onChange={(event) => void updateStage(lead.id, event.target.value as Stage)}>{stages.map((stage) => <option key={stage.value} value={stage.value}>{stage.label}</option>)}</select>{lead.stage === 'lost' && lead.lostReason && <small>{lead.lostReason}</small>}</td><td>{lead.createdAt ? new Intl.DateTimeFormat('en-UG', { dateStyle: 'medium' }).format(new Date(lead.createdAt)) : '—'}</td><td onClick={(event) => event.stopPropagation()}>{lead.clientId ? <Link href={`/admin/clients/${encodeURIComponent(lead.clientId)}`} aria-label="Open converted client"><ArrowUpRight /></Link> : lead.stage === 'won' ? <Button size="sm" variant="outline" disabled={saving === lead.id} onClick={() => void convertLead(lead.id)}>Convert</Button> : <Target aria-label="Prospect" />}</td></tr>)}
        {!loading && filtered.length === 0 && <tr><td colSpan={6}><div className={styles.empty}><Target /><strong>{leads.length ? 'No matching leads' : 'No leads yet'}</strong><span>New Contact Us and Start a Project submissions will appear here after successful submission.</span></div></td></tr>}
      </tbody></table></div>
    </section>
  </div>
}
