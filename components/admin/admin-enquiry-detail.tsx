'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'
import { ArrowLeft, ArrowUpRight, CalendarDays, CheckCircle2, CircleAlert, Clock3, ExternalLink, LoaderCircle, Mail, Phone } from 'lucide-react'
import { Button } from '@/components/ui/button'
import styles from './admin-enquiry-detail.module.css'

type EnquiryStatus = 'new' | 'under_review' | 'awaiting_information' | 'preparing_quotation' | 'quotation_sent' | 'converted' | 'closed'
type Enquiry = {
  id: string; reference: string; type: 'contact' | 'project'; name: string; email: string; organisation: string; telephone: string
  topic: string; subject: string; service: string; description: string; objective: string; budget: string; timeline: string
  country: string; website: string; message: string; status: EnquiryStatus; clientId: string | null; clientReference: string | null; createdAt: string | null; updatedAt: string | null
}
const statuses: { value: EnquiryStatus; label: string }[] = [
  { value: 'new', label: 'New' }, { value: 'under_review', label: 'Under review' },
  { value: 'awaiting_information', label: 'Awaiting information' }, { value: 'preparing_quotation', label: 'Preparing quotation' },
  { value: 'quotation_sent', label: 'Quotation sent' }, { value: 'converted', label: 'Converted' }, { value: 'closed', label: 'Closed' },
]
function date(value: string | null) {
  if (!value) return 'Not provided'
  const parsed = new Date(value)
  return Number.isNaN(parsed.getTime()) ? 'Not provided' : new Intl.DateTimeFormat('en-UG', { dateStyle: 'full', timeStyle: 'short' }).format(parsed)
}
function websiteUrl(value: string) {
  try { const url = new URL(value); return url.protocol === 'https:' || url.protocol === 'http:' ? url.toString() : null } catch { return null }
}
function nextStep(status: EnquiryStatus) {
  const steps: Record<EnquiryStatus, string> = {
    new: 'Review the request, verify the contact details and make the first response.',
    under_review: 'Assess the requirements, identify any missing information and decide the appropriate next step.',
    awaiting_information: 'Contact the enquirer and request the outstanding details. Update the status when they respond.',
    preparing_quotation: 'Confirm scope, pricing and delivery assumptions, then prepare the quotation.',
    quotation_sent: 'Follow up on the quotation and record the client decision.',
    converted: 'Create or link the client record and initiate the delivery handover.',
    closed: 'No further action is expected. Reopen the enquiry if the conversation resumes.',
  }
  return steps[status]
}

export function AdminEnquiryDetail({ id }: { id: string }) {
  const [enquiry, setEnquiry] = useState<Enquiry | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const [notice, setNotice] = useState('')
  const [converting, setConverting] = useState(false)
  const router = useRouter()

  async function load() {
    setLoading(true); setError('')
    try {
      const response = await fetch(`/api/admin/enquiries/${encodeURIComponent(id)}`, { cache: 'no-store' })
      const payload = await response.json() as { enquiry?: Enquiry; error?: string }
      if (!response.ok || !payload.enquiry) throw new Error(payload.error ?? 'Unable to load this enquiry.')
      setEnquiry(payload.enquiry)
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to load this enquiry.') }
    finally { setLoading(false) }
  }
  useEffect(() => { void load() }, [id])

  async function changeStatus(status: EnquiryStatus) {
    if (!enquiry || status === enquiry.status) return
    setSaving(true); setError(''); setNotice('')
    try {
      const response = await fetch('/api/admin/enquiries', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: enquiry.id, status }) })
      const payload = await response.json() as { error?: string }
      if (!response.ok) throw new Error(payload.error ?? 'Could not update status.')
      setEnquiry({ ...enquiry, status })
      setNotice('Status updated and recorded in the activity log.')
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Could not update status.') }
    finally { setSaving(false) }
  }

  async function convertToClient() {
    if (!enquiry) return
    setConverting(true); setError(''); setNotice('')
    try {
      const response = await fetch('/api/admin/enquiries/' + encodeURIComponent(enquiry.id) + '/convert', { method: 'POST' })
      const payload = await response.json() as { clientId?: string; reference?: string; error?: string }
      if (!response.ok || !payload.clientId) throw new Error(payload.error ?? 'Could not convert this enquiry.')
      setNotice('Client record is ready. Opening the client profile…')
      router.push('/admin/clients/' + encodeURIComponent(payload.clientId))
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Could not convert this enquiry.') }
    finally { setConverting(false) }
  }
  if (loading) return <div className={styles.state}><LoaderCircle className={styles.spin} /><strong>Loading enquiry details…</strong><span>Retrieving the complete submission.</span></div>
  if (error && !enquiry) return <div className={styles.state}><CircleAlert /><strong>We couldn't open this enquiry</strong><span>{error}</span><Button onClick={() => void load()} variant="outline">Try again</Button><Link href="/admin/enquiries">Back to enquiries</Link></div>
  if (!enquiry) return null
  const website = websiteUrl(enquiry.website)
  const project = enquiry.type === 'project'

  return (
    <div className={styles.page}>
      <Link href="/admin/enquiries" className={styles.back}><ArrowLeft aria-hidden="true" /> Back to enquiries</Link>
      <header className={styles.header}>
        <div className={styles.heading}>
          <div className={styles.meta}><span>{project ? 'PROJECT ENQUIRY' : 'GENERAL ENQUIRY'}</span><span className={styles.reference}>{enquiry.reference}</span></div>
          <h1>{enquiry.name}</h1>
          <p>{enquiry.organisation || (project ? 'Project request submitted through the website' : 'Contact request submitted through the website')}</p>
          <div className={styles.received}><CalendarDays aria-hidden="true" /> Received {date(enquiry.createdAt)}</div>
        </div>
        <div className={styles.statusCard}>
          <label htmlFor="enquiry-status">CURRENT STATUS</label>
          <select id="enquiry-status" value={enquiry.status} disabled={saving} onChange={(event) => void changeStatus(event.target.value as EnquiryStatus)}>
            {statuses.map((status) => <option key={status.value} value={status.value}>{status.label}</option>)}
          </select>
          <span>{saving ? 'Saving status…' : 'Changes are recorded automatically.'}</span>
          {enquiry.clientId ? <Link href={'/admin/clients/' + encodeURIComponent(enquiry.clientId)} className={styles.clientLink}>Open client · {enquiry.clientReference}</Link> : <Button type="button" size="sm" onClick={() => void convertToClient()} disabled={converting || saving}>{converting ? 'Converting…' : 'Convert to client'}</Button>}
        </div>
      </header>

      {error && <div className={styles.error} role="alert"><CircleAlert />{error}</div>}
      {notice && <div className={styles.notice} role="status"><CheckCircle2 />{notice}</div>}

      <section className={styles.nextStep}>
        <div className={styles.nextIcon}><Clock3 aria-hidden="true" /></div>
        <div><span>RECOMMENDED NEXT ACTION</span><p>{nextStep(enquiry.status)}</p></div>
      </section>

      <div className={styles.columns}>
        <main className={styles.main}>
          <section className={styles.card}>
            <div className={styles.cardHead}><div><span>01 / SUBMISSION</span><h2>{project ? 'Project requirements' : 'Message details'}</h2></div></div>
            {project ? (
              <div className={styles.fields}>
                {enquiry.service && <Field label="Service requested" value={enquiry.service} />}
                {enquiry.objective && <Field label="Project objective" value={enquiry.objective} wide />}
                {enquiry.description && <Field label="Project description" value={enquiry.description} wide />}
                {enquiry.budget && <Field label="Estimated budget" value={enquiry.budget} />}
                {enquiry.timeline && <Field label="Expected timeline" value={enquiry.timeline} />}
                {enquiry.website && <Field label="Existing website" value={enquiry.website} />}
                {enquiry.topic && <Field label="Topic" value={enquiry.topic} />}
                {enquiry.subject && <Field label="Subject" value={enquiry.subject} />}
                {enquiry.message && <Field label="Additional message" value={enquiry.message} wide />}
              </div>
            ) : (
              <div className={styles.message}><span>{enquiry.subject || enquiry.topic || 'MESSAGE FROM ENQUIRER'}</span><p>{enquiry.message || enquiry.description || enquiry.objective || 'No message was included in this submission.'}</p></div>
            )}
          </section>
          <section className={styles.card}>
            <div className={styles.cardHead}><div><span>02 / INTERNAL HANDLING</span><h2>Processing instructions</h2></div></div>
            <ol className={styles.instructions}>
              <li><strong>Review the submission.</strong><span>Confirm the request is clear and identify any missing information.</span></li>
              <li><strong>Contact the enquirer.</strong><span>Use the email or telephone actions. Keep communication professional and reference the enquiry ID.</span></li>
              <li><strong>Update the status.</strong><span>Move the enquiry forward after each meaningful interaction so the team can see its current position.</span></li>
              <li><strong>Progress the opportunity.</strong><span>Prepare a quotation where appropriate. When accepted, convert it into a client and delivery workflow.</span></li>
            </ol>
            <p className={styles.internalNote}>Do not mark an enquiry as converted until the client relationship is confirmed. Do not close it simply because a response is pending.</p>
          </section>
        </main>

        <aside className={styles.sidebar}>
          <section className={styles.card}>
            <div className={styles.cardHead}><div><span>03 / CONTACT</span><h2>Enquirer information</h2></div></div>
            <div className={styles.contact}>
              <div className={styles.contactMark}>{enquiry.name.slice(0,1).toUpperCase()}</div>
              <strong>{enquiry.name}</strong>
              {enquiry.organisation && <span>{enquiry.organisation}</span>}
            </div>
            <div className={styles.contactActions}>
              {enquiry.email && <a href={`mailto:${enquiry.email}?subject=${encodeURIComponent(`Re: Reel Span enquiry ${enquiry.reference}`)}`}><Mail /> Email enquirer <ArrowUpRight /></a>}
              {enquiry.telephone && <a href={`tel:${enquiry.telephone}`}><Phone /> Call enquirer <ArrowUpRight /></a>}
            </div>
            <div className={styles.contactDetails}>
              <Field label="Email address" value={enquiry.email || 'Not provided'} />
              <Field label="Telephone" value={enquiry.telephone || 'Not provided'} />
              <Field label="Country" value={enquiry.country || 'Not provided'} />
              <Field label="Website" value={website ? website : 'Not provided'} />
              {website && <a className={styles.external} href={website} target="_blank" rel="noreferrer">Visit website <ExternalLink /></a>}
            </div>
          </section>
          <section className={styles.card}>
            <div className={styles.cardHead}><div><span>04 / RECORD</span><h2>Submission history</h2></div></div>
            <div className={styles.recordRow}><span>Reference</span><strong>{enquiry.reference}</strong></div>
            <div className={styles.recordRow}><span>Channel</span><strong>Website · {project ? 'Start a Project' : 'Contact Us'}</strong></div>
            <div className={styles.recordRow}><span>Last updated</span><strong>{date(enquiry.updatedAt)}</strong></div>
            <div className={styles.recordRow}><span>Record ID</span><code>{enquiry.id}</code></div>
          </section>
        </aside>
      </div>
    </div>
  )
}

function Field({ label, value, wide }: { label: string; value: string; wide?: boolean }) {
  return <div className={wide ? styles.fieldWide : styles.field}><span>{label}</span><strong>{value}</strong></div>
}
