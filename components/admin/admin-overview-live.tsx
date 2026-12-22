'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'
import { ArrowRight, ArrowUpRight, CircleAlert, Inbox, LoaderCircle, RefreshCw, TrendingUp, Users } from 'lucide-react'
import { Button } from '@/components/ui/button'
import styles from './admin-pages.module.css'
import local from './admin-overview-live.module.css'

type Recent = { id: string; reference: string; name: string; email: string; type: 'contact' | 'project'; service: string; status: string; createdAt: string | null }
type Overview = { total: number; new: number; active: number; converted: number; closed: number; recent: Recent[] }
function formatDate(value: string | null) {
  if (!value) return 'Date unavailable'
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? 'Date unavailable' : new Intl.DateTimeFormat('en-UG', { dateStyle: 'medium', timeStyle: 'short' }).format(date)
}
function label(value: string) { return value.replaceAll('_', ' ').replace(/\b\w/g, (letter) => letter.toUpperCase()) }

export function AdminOverviewLive() {
  const [data, setData] = useState<Overview | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  async function load() {
    setLoading(true); setError('')
    try {
      const response = await fetch('/api/admin/overview', { cache: 'no-store' })
      const payload = await response.json() as Overview & { error?: string }
      if (!response.ok) throw new Error(payload.error ?? 'Dashboard metrics could not be loaded.')
      setData(payload)
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Dashboard metrics could not be loaded.') }
    finally { setLoading(false) }
  }
  useEffect(() => { void load() }, [])

  const metrics = [
    { label: 'Total enquiries', value: data?.total, detail: 'All website submissions', icon: Inbox, href: '/admin/enquiries' },
    { label: 'New enquiries', value: data?.new, detail: 'Require initial review', icon: CircleAlert, href: '/admin/enquiries?status=new' },
    { label: 'In progress', value: data?.active, detail: 'Being actively handled', icon: TrendingUp, href: '/admin/enquiries' },
    { label: 'Converted', value: data?.converted, detail: 'Confirmed opportunities', icon: Users, href: '/admin/enquiries?status=converted' },
  ]

  return (
    <div className={styles.page}>
      <div className={styles.pageHeading}>
        <div><p className={`${styles.eyebrow} font-mono`}>BUSINESS OPERATIONS / OVERVIEW</p><h1 className={`${styles.pageTitle} font-serif`}>A clearer view of the work.</h1><p className={styles.pageDescription}>Your live business snapshot, starting with incoming website enquiries and the opportunities your team is handling.</p></div>
        <Button type="button" variant="outline" onClick={() => void load()} disabled={loading}>{loading ? <LoaderCircle data-icon="inline-start" className={local.spin} /> : <RefreshCw data-icon="inline-start" />}Refresh overview</Button>
      </div>

      <section className={styles.metricsSection} aria-labelledby="metrics-heading">
        <div className={styles.sectionHeading}><div><p className={`${styles.eyebrow} font-mono`}>LIVE WORKLOAD</p><h2 id="metrics-heading" className={`${styles.sectionTitle} font-serif`}>Enquiry pipeline</h2></div><span className={styles.dataNote}>{error ? <CircleAlert aria-hidden="true" /> : <span className={local.liveDot} />} {error ? 'Data unavailable' : 'Live Firestore data'}</span></div>
        {error && <div className={local.error} role="alert"><CircleAlert />{error}<button type="button" onClick={() => void load()}>Retry</button></div>}
        <div className={styles.metricGrid}>
          {metrics.map(({ label: metricLabel, value, detail, icon: Icon, href }) => <Link href={href} className={styles.metricCard} key={metricLabel}><div className={styles.metricTop}><span>{metricLabel}</span><Icon aria-hidden="true" /></div><strong className={`${styles.metricValue} font-serif`}>{loading ? '—' : value ?? 0}</strong><span className={styles.metricDetail}>{detail}</span></Link>)}
        </div>
      </section>

      <section className={styles.listPanel}>
        <div className={styles.listPanelHead}><div><p className={`${styles.eyebrow} font-mono`}>LATEST WEBSITE SUBMISSIONS</p><h2 className={`${styles.sectionTitle} font-serif`}>Recent enquiries</h2></div><Link href="/admin/enquiries" className={styles.textLink}>Open enquiry inbox <ArrowRight aria-hidden="true" /></Link></div>
        {loading ? <div className={local.empty}>Loading the latest submissions…</div> : !data?.recent.length ? <div className={local.empty}><Inbox /><strong>No enquiries received yet</strong><span>Contact Us and Start a Project submissions will appear here.</span></div> : (
          <div className={local.recentList}>
            {data.recent.map((item) => <Link href={`/admin/enquiries/${encodeURIComponent(item.id)}`} key={item.id} className={local.recentItem}>
              <span className={local.recentIcon}>{item.type === 'project' ? 'P' : 'C'}</span>
              <span className={local.recentMain}><strong>{item.name}</strong><small>{item.reference} · {item.email || 'No email provided'}</small></span>
              <span className={local.recentService}>{item.service || (item.type === 'project' ? 'Project enquiry' : 'General enquiry')}</span>
              <span className={local.recentStatus}>{label(item.status)}</span>
              <span className={local.recentDate}>{formatDate(item.createdAt)}</span>
              <ArrowUpRight className={local.recentArrow} aria-hidden="true" />
            </Link>)}
          </div>
        )}
      </section>

      <div className={local.footerNote}><CircleAlert aria-hidden="true" /><p><strong>More operational modules are coming online in stages.</strong> Enquiry metrics are live. Client, quotation, invoice, project and task totals will become available as those modules are connected to their records.</p></div>
    </div>
  )
}
