'use client'

import { useEffect, useState, type FormEvent } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { AlertCircle, ArrowLeft, CheckCircle2, LoaderCircle, Mail, Phone, Save } from 'lucide-react'
import { Button } from '@/components/ui/button'
import styles from './admin-lead-detail.module.css'

type Lead = {
  id: string; reference: string; name: string; organisation: string; primaryEmail: string
  telephone: string; country: string; service: string; message: string; budget: string
  timeline: string; source: string; stage: string; ownerUid: string | null
  nextFollowUpAt: string | null; estimatedValue: number | null; lostReason: string
  clientId: string | null; clientReference: string | null; createdAt: string | null; updatedAt: string | null
}
type Entry = { id: string; type: string; interactionType?: string; body: string; outcome?: string; nextAction?: string; actorName: string; createdAt: string | null }
type TeamMember = { uid: string; displayName: string; email: string; role: string }

const stages = [
  ['new', 'New'], ['contacted', 'Contacted'], ['qualified', 'Qualified'],
  ['proposal_in_progress', 'Proposal in progress'], ['proposal_sent', 'Proposal sent'],
  ['negotiation', 'Negotiation'], ['won', 'Won'], ['lost', 'Lost'], ['nurturing', 'Nurturing'],
]

export function AdminLeadDetail({ id }: { id: string }) {
  const [lead, setLead] = useState<Lead | null>(null)
  const [timeline, setTimeline] = useState<Entry[]>([])
  const [members, setMembers] = useState<TeamMember[]>([])
  const [canAssign, setCanAssign] = useState(false)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [note, setNote] = useState('')
  const [interactionType, setInteractionType] = useState('note')
  const [outcome, setOutcome] = useState('')
  const [nextAction, setNextAction] = useState('')
  const [occurredAt, setOccurredAt] = useState('')
  const [follow, setFollow] = useState('')
  const [value, setValue] = useState('')
  const router = useRouter()

  async function load() {
    setLoading(true)
    setError('')
    try {
      const response = await fetch('/api/admin/leads/' + encodeURIComponent(id), { cache: 'no-store' })
      const payload = await response.json() as { lead: Lead; timeline?: Entry[]; mergedInto?: string; error?: string }
      if (response.status === 410 && typeof payload.mergedInto === 'string') { router.replace('/admin/leads/' + encodeURIComponent(payload.mergedInto)); return }
      if (!response.ok) throw new Error(payload.error ?? 'Lead could not be loaded.')
      setLead(payload.lead)
      setTimeline(payload.timeline ?? [])
      setFollow(payload.lead.nextFollowUpAt ? payload.lead.nextFollowUpAt.slice(0, 10) : '')
      setValue(payload.lead.estimatedValue == null ? '' : String(payload.lead.estimatedValue))

      const teamResponse = await fetch('/api/admin/team', { cache: 'no-store' })
      if (teamResponse.ok) {
        const teamPayload = await teamResponse.json() as { members?: TeamMember[] }
        setMembers(Array.isArray(teamPayload.members) ? teamPayload.members : [])
        setCanAssign(true)
      } else {
        setMembers([])
        setCanAssign(false)
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Lead could not be loaded.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { void load() }, [id])

  async function save() {
    if (!lead) return
    setSaving(true)
    setError('')
    setNotice('')
    try {
      const response = await fetch('/api/admin/leads/' + encodeURIComponent(id), {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          stage: lead.stage,
          nextFollowUpAt: follow || null,
          estimatedValue: value === '' ? null : Number(value),
          ...(canAssign ? { ownerUid: lead.ownerUid ?? '' } : {}),
        }),
      })
      const payload = await response.json() as { lead: Partial<Lead>; error?: string }
      if (!response.ok) throw new Error(payload.error ?? 'Lead could not be saved.')
      setLead({ ...lead, ...payload.lead })
      setNotice('Lead details saved and logged.')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Lead could not be saved.')
    } finally {
      setSaving(false)
    }
  }

  async function addInteraction(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSaving(true)
    setError('')
    try {
      const response = await fetch('/api/admin/leads/' + encodeURIComponent(id), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ body: note, interactionType, outcome, nextAction, occurredAt: occurredAt ? new Date(occurredAt).toISOString() : null }),
      })
      const payload = await response.json() as { error?: string }
      if (!response.ok) throw new Error(payload.error ?? 'Note could not be saved.')
      setNote('')
      setOutcome('')
      setNextAction('')
      setOccurredAt('')
      await load()
      setNotice(interactionType === 'note' ? 'Internal note added.' : 'Interaction recorded.')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Note could not be saved.')
    } finally {
      setSaving(false)
    }
  }

  if (loading) return <div className={styles.state}><LoaderCircle /><strong>Loading lead…</strong></div>
  if (!lead) return <div className={styles.state}><AlertCircle /><strong>Lead unavailable</strong><span>{error}</span><Link href="/admin/leads">Back to leads</Link></div>

  return (
    <div className={styles.page}>
      <Link href="/admin/leads" className={styles.back}><ArrowLeft />Back to leads</Link>
      <header className={styles.header}>
        <div><span>{lead.reference} · {lead.source.replaceAll('_', ' ')}</span><h1>{lead.organisation || lead.name}</h1><p>{lead.name} · {lead.service || 'Service not specified'}</p></div>
        {lead.clientId && <Button onClick={() => router.push('/admin/clients/' + encodeURIComponent(lead.clientId!))}>Open client · {lead.clientReference}</Button>}
      </header>
      {error && <p className={styles.error} role="alert"><AlertCircle />{error}</p>}
      {notice && <p className={styles.notice} role="status"><CheckCircle2 />{notice}</p>}

      <div className={styles.grid}>
        <section className={styles.card}>
          <span>OPPORTUNITY MANAGEMENT</span>
          <h2>Pipeline and follow-up</h2>
          <label>Pipeline stage<select value={lead.stage} onChange={event => setLead({ ...lead, stage: event.target.value })}>{stages.map(([stage, label]) => <option key={stage} value={stage}>{label}</option>)}</select></label>
          {canAssign && <label>Assigned team member<select value={lead.ownerUid ?? ''} onChange={event => setLead({ ...lead, ownerUid: event.target.value || null })}><option value="">Unassigned</option>{members.map(member => <option key={member.uid} value={member.uid}>{member.displayName || member.email} · {member.role.replaceAll('_', ' ')}</option>)}</select></label>}
          <label>Next follow-up date<input type="date" value={follow} onChange={event => setFollow(event.target.value)} /></label>
          <label>Estimated opportunity value<input type="number" min="0" step="0.01" value={value} onChange={event => setValue(event.target.value)} /></label>
          <Button onClick={() => void save()} disabled={saving}><Save data-icon="inline-start" />Save opportunity</Button>
        </section>

        <section className={styles.card}>
          <span>CONTACT DETAILS</span><h2>{lead.name}</h2><p>{lead.organisation || 'No organisation supplied'}</p>
          <a href={'mailto:' + lead.primaryEmail}><Mail />{lead.primaryEmail || 'No email'}</a>
          {lead.telephone && <a href={'tel:' + lead.telephone}><Phone />{lead.telephone}</a>}
          <dl><dt>Country</dt><dd>{lead.country || '—'}</dd><dt>Budget</dt><dd>{lead.budget || '—'}</dd><dt>Timeline</dt><dd>{lead.timeline || '—'}</dd><dt>Received</dt><dd>{lead.createdAt ? new Date(lead.createdAt).toLocaleString('en-UG') : '—'}</dd></dl>
        </section>
      </div>

      <section className={styles.card}>
        <span>CRM INTERACTION HISTORY</span><h2>Log an interaction</h2>
        <form onSubmit={addInteraction}>
          <label>Interaction type<select value={interactionType} onChange={event => setInteractionType(event.target.value)}><option value="note">Internal note</option><option value="call">Phone call</option><option value="email">Email</option><option value="whatsapp">WhatsApp</option><option value="meeting">Meeting</option></select></label>
          <label>Summary *<textarea required minLength={2} maxLength={4000} rows={3} value={note} onChange={event => setNote(event.target.value)} placeholder="What was discussed or agreed?" /></label>
          {interactionType !== 'note' && <>
            <label>Outcome<input maxLength={1000} value={outcome} onChange={event => setOutcome(event.target.value)} placeholder="e.g. Client requested a revised quotation" /></label>
            <label>Next action<input maxLength={1000} value={nextAction} onChange={event => setNextAction(event.target.value)} placeholder="e.g. Send revised quotation" /></label>
            <label>Date and time<input type="datetime-local" value={occurredAt} onChange={event => setOccurredAt(event.target.value)} /></label>
          </>}
          <Button type="submit" disabled={saving || note.trim().length < 2}>Save {interactionType === 'note' ? 'note' : 'interaction'}</Button>
        </form>
        <h2>Timeline</h2>
        <div className={styles.timeline}>{timeline.map(item => <article key={item.id}><b>{(item.interactionType || item.type).replaceAll('.', ' ').replaceAll('_', ' ')}</b><p>{item.body}</p>{item.outcome && <p><strong>Outcome:</strong> {item.outcome}</p>}{item.nextAction && <p><strong>Next action:</strong> {item.nextAction}</p>}<small>{item.actorName || 'Team member'} · {item.createdAt ? new Date(item.createdAt).toLocaleString('en-UG') : 'Time unavailable'}</small></article>)}{timeline.length === 0 && <p>No activity recorded yet.</p>}</div>
      </section>
    </div>
  )
}
