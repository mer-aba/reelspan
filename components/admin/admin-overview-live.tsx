'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'
import { ArrowRight, ArrowUpRight, CircleAlert, Inbox, LoaderCircle, RefreshCw, TrendingUp, Users } from 'lucide-react'
import { Button } from '@/components/ui/button'
import styles from './admin-pages.module.css'
import local from './admin-overview-live.module.css'

type Recent = { id: string; reference: string; name: string; email: string; type: 'contact' | 'project'; service: string; status: string; createdAt: string | null }
type Overview = { total: number | null; new: number | null; active: number | null; converted: number | null; recent: Recent[]; canViewEnquiries?: boolean; counts: { leads: number | null; clients: number | null; projects: number | null; tasks: number | null; quotations: number | null; invoices: number | null } }
function formatDate(value: string | null) {
  if (!value) return 'Date unavailable'
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? 'Date unavailable' : new Intl.DateTimeFormat('en-UG', { dateStyle: 'medium', timeStyle: 'short' }).format(date)
}
function label(value: string) { return value.replaceAll('_', ' ').replace(/\b\w/g, letter => letter.toUpperCase()) }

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
      setData({ ...payload, counts: payload.counts ?? { leads: null, clients: null, projects: null, tasks: null, quotations: null, invoices: null } })
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Dashboard metrics could not be loaded.') }
    finally { setLoading(false) }
  }
  useEffect(() => { void load() }, [])

  const metrics = [
    { label: 'Total enquiries', value: data?.total, detail: 'All website submissions', icon: Inbox, href: '/admin/enquiries' },
    { label: 'New enquiries', value: data?.new, detail: 'Require initial review', icon: CircleAlert, href: '/admin/enquiries?status=new' },
    { label: 'In progress', value: data?.active, detail: 'Being actively handled', icon: TrendingUp, href: '/admin/enquiries' },
    { label: 'Converted', value: data?.converted, detail: 'Confirmed opportunities', icon: Users, href: '/admin/enquiries?status=converted' },
  ].filter(item => item.value !== null && item.value !== undefined)
  const operational = [
    { label: 'Leads', value: data?.counts.leads, href: '/admin/leads' },
    { label: 'Client organisations', value: data?.counts.clients, href: '/admin/clients' },
    { label: 'Projects', value: data?.counts.projects, href: '/admin/projects' },
    { label: 'Tasks', value: data?.counts.tasks, href: '/admin/tasks' },
    { label: 'Quotations', value: data?.counts.quotations, href: '/admin/quotations' },
    { label: 'Invoices', value: data?.counts.invoices, href: '/admin/invoices' },
  ].filter(item => item.value !== null && item.value !== undefined)

  return (
    <div className={styles.page}>
      <div className={styles.pageHeading}>
        <div><p className={styles.eyebrow + ' font-mono'}>BUSINESS OPERATIONS / OVERVIEW</p><h1 className={styles.pageTitle + ' font-serif'}>A clearer view of the work.</h1><p className={styles.pageDescription}>Your live business snapshot across enquiries, prospects, client organisations, delivery and finance.</p></div>
        <Button type="button" variant="outline" onClick={() => void load()} disabled={loading}>{loading ? <LoaderCircle data-icon="inline-start" className={local.spin} /> : <RefreshCw data-icon="inline-start" />}Refresh overview</Button>
      </div>

      {metrics.length > 0 && <section className={styles.metricsSection} aria-labelledby="metrics-heading">
        <div className={styles.sectionHeading}><div><p className={styles.eyebrow + ' font-mono'}>LIVE WORKLOAD</p><h2 id="metrics-heading" className={styles.sectionTitle + ' font-serif'}>Enquiry pipeline</h2></div><span className={styles.dataNote}>{error ? <CircleAlert aria-hidden="true" /> : <span className={local.liveDot} />} {error ? 'Data unavailable' : 'Live Firestore data'}</span></div>
        {error && <div className={local.error} role="alert"><CircleAlert />{error}<button type="button" onClick={() => void load()}>Retry</button></div>}
        <div className={styles.metricGrid}>{metrics.map(({ label: metricLabel, value, detail, icon: Icon, href }) => <Link href={href} className={styles.metricCard} key={metricLabel}><div className={styles.metricTop}><span>{metricLabel}</span><Icon aria-hidden="true" /></div><strong className={styles.metricValue + ' font-serif'}>{loading ? '—' : value ?? 0}</strong><span className={styles.metricDetail}>{detail}</span></Link>)}</div>
      </section>}

      {operational.length > 0 && <section className={styles.metricsSection}><div className={styles.sectionHeading}><div><p className={styles.eyebrow + ' font-mono'}>OPERATIONS SNAPSHOT</p><h2 className={styles.sectionTitle + ' font-serif'}>Across the business</h2></div><span className={styles.dataNote}>Live records</span></div><div className={styles.metricGrid}>{operational.map(item => <Link href={item.href} className={styles.metricCard} key={item.label}><div className={styles.metricTop}><span>{item.label}</span><ArrowUpRight aria-hidden="true" /></div><strong className={styles.metricValue + ' font-serif'}>{loading ? '—' : item.value}</strong><span className={styles.metricDetail}>Open workspace</span></Link>)}</div></section>}

      {data?.canViewEnquiries && data?.recent && <section className={styles.listPanel}>
        <div className={styles.listPanelHead}><div><p className={styles.eyebrow + ' font-mono'}>LATEST WEBSITE SUBMISSIONS</p><h2 className={styles.sectionTitle + ' font-serif'}>Recent enquiries</h2></div><Link href="/admin/enquiries" className={styles.textLink}>Open enquiry inbox <ArrowRight aria-hidden="true" /></Link></div>
        {loading ? <div className={local.empty}>Loading the latest submissions…</div> : !data.recent.length ? <div className={local.empty}><Inbox /><strong>No enquiries received yet</strong><span>Contact Us and Start a Project submissions will appear here.</span></div> : <div className={local.recentList}>{data.recent.map(item => <Link href={'/admin/enquiries/' + encodeURIComponent(item.id)} key={item.id} className={local.recentItem}><span className={local.recentIcon}>{item.type === 'project' ? 'P' : 'C'}</span><span className={local.recentMain}><strong>{item.name}</strong><small>{item.reference} · {item.email || 'No email provided'}</small></span><span className={local.recentService}>{item.service || (item.type === 'project' ? 'Project enquiry' : 'General enquiry')}</span><span className={local.recentStatus}>{label(item.status)}</span><span className={local.recentDate}>{formatDate(item.createdAt)}</span><ArrowUpRight className={local.recentArrow} aria-hidden="true" /></Link>)}</div>}
      </section>}

      <div className={local.footerNote}><CircleAlert aria-hidden="true" /><p><strong>One operational workspace.</strong> Metrics are shown only for modules your role is permitted to access. Open a module to review the underlying records.</p></div>
    </div>
  )
}
