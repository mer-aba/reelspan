'use client'

import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { AlertCircle, ArrowLeft, CalendarDays, CheckCircle2, Circle, FolderKanban, Plus, RefreshCw } from 'lucide-react'
import { Button } from '@/components/ui/button'
import styles from './admin-project-detail.module.css'

type Milestone = { id: string; title: string; description: string; dueDate: string; status: 'not_started' | 'in_progress' | 'blocked' | 'completed' }
type Task = { id: string; reference: string; title: string; status: string; dueDate: string; assigneeUid: string }
type Project = { id: string; reference: string; clientId: string; clientReference: string; organisation: string; name: string; description: string; status: string; priority: string; managerUid: string; startDate: string; targetDate: string; budgetAmount: number | null; currency: string }
const milestoneLabels: Record<Milestone['status'], string> = { not_started: 'Not started', in_progress: 'In progress', blocked: 'Blocked', completed: 'Completed' }

export function AdminProjectDetail({ id }: { id: string }) {
  const router = useRouter()
  const [project, setProject] = useState<Project | null>(null)
  const [milestones, setMilestones] = useState<Milestone[]>([])
  const [tasks, setTasks] = useState<Task[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [showForm, setShowForm] = useState(false)
  const [form, setForm] = useState({ title: '', description: '', dueDate: '' })
  const load = useCallback(async () => {
    setLoading(true); setError('')
    try {
      const response = await fetch('/api/admin/projects/' + encodeURIComponent(id), { cache: 'no-store' })
      const payload = await response.json()
      if (!response.ok) throw new Error(payload.error ?? 'Project workspace could not be loaded.')
      setProject(payload.project); setMilestones(payload.milestones ?? []); setTasks(payload.tasks ?? [])
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Project workspace could not be loaded.') }
    finally { setLoading(false) }
  }, [id])
  useEffect(() => { void load() }, [load])
  const progress = useMemo(() => milestones.length ? Math.round(milestones.filter(m => m.status === 'completed').length / milestones.length * 100) : 0, [milestones])
  async function createMilestone(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setSaving(true); setError('')
    try {
      const response = await fetch('/api/admin/projects/' + encodeURIComponent(id) + '/milestones', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(form) })
      const payload = await response.json()
      if (!response.ok) throw new Error(payload.error ?? 'Milestone could not be created.')
      setForm({ title: '', description: '', dueDate: '' }); setShowForm(false); await load()
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Milestone could not be created.') }
    finally { setSaving(false) }
  }
  async function updateMilestone(milestoneId: string, status: Milestone['status']) {
    setSaving(true); setError('')
    try {
      const response = await fetch('/api/admin/projects/' + encodeURIComponent(id) + '/milestones', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ milestoneId, status }) })
      const payload = await response.json()
      if (!response.ok) throw new Error(payload.error ?? 'Milestone could not be updated.')
      setMilestones(items => items.map(item => item.id === milestoneId ? { ...item, ...payload.milestone } : item))
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Milestone could not be updated.') }
    finally { setSaving(false) }
  }
  if (loading && !project) return <div className={styles.loading}>Loading project workspace…</div>
  if (!project) return <div className={styles.error} role="alert">{error || 'Project not found.'}<Button variant="outline" onClick={() => router.push('/admin/projects')}>Back to projects</Button></div>
  return <div className={styles.wrap}>
    <Link href="/admin/projects" className={styles.back}><ArrowLeft size={16}/>Back to projects</Link>
    <header className={styles.header}><div><span>{project.reference}</span><h1>{project.name}</h1><p>{project.organisation || 'Client organisation'} · {project.status.replaceAll('_', ' ')}</p></div><Button variant="outline" onClick={() => void load()} disabled={loading}><RefreshCw size={15}/>Refresh</Button></header>
    {error && <div className={styles.error} role="alert"><AlertCircle size={17}/>{error}</div>}
    <section className={styles.summary}>
      <div><span>PROJECT PROGRESS</span><strong>{progress}%</strong><div className={styles.track}><i style={{ width: progress + '%' }}/></div><small>{milestones.filter(m => m.status === 'completed').length} of {milestones.length} milestones completed</small></div>
      <div><span>PROJECT MANAGER</span><strong>{project.managerUid ? 'Assigned' : 'Unassigned'}</strong><small>Managed through the team directory</small></div>
      <div><span>TARGET DATE</span><strong>{project.targetDate ? new Date(project.targetDate + 'T12:00:00').toLocaleDateString('en-UG') : 'Not set'}</strong><small>{project.startDate ? 'Started ' + new Date(project.startDate + 'T12:00:00').toLocaleDateString('en-UG') : 'Start date not set'}</small></div>
    </section>
    <div className={styles.columns}>
      <section className={styles.panel}><div className={styles.panelHead}><div><span>DELIVERY PLAN</span><h2>Milestones</h2></div><Button onClick={() => setShowForm(value => !value)}><Plus size={15}/>Add milestone</Button></div>
        {showForm && <form className={styles.form} onSubmit={createMilestone}><label>Milestone title *<input required minLength={2} maxLength={160} value={form.title} onChange={e => setForm({ ...form, title: e.target.value })}/></label><label>Description<textarea rows={3} maxLength={2000} value={form.description} onChange={e => setForm({ ...form, description: e.target.value })}/></label><label>Due date<input type="date" value={form.dueDate} onChange={e => setForm({ ...form, dueDate: e.target.value })}/></label><div><Button type="button" variant="outline" onClick={() => setShowForm(false)}>Cancel</Button><Button type="submit" disabled={saving}>{saving ? 'Saving…' : 'Create milestone'}</Button></div></form>}
        <div className={styles.milestones}>{milestones.map(m => <article key={m.id}><div className={styles.milestoneIcon}>{m.status === 'completed' ? <CheckCircle2/> : m.status === 'blocked' ? <AlertCircle/> : <Circle/>}</div><div className={styles.milestoneBody}><strong>{m.title}</strong>{m.description && <p>{m.description}</p>}<small><CalendarDays size={13}/>{m.dueDate ? new Date(m.dueDate + 'T12:00:00').toLocaleDateString('en-UG') : 'No due date'}</small></div><select aria-label={'Status for ' + m.title} disabled={saving} value={m.status} onChange={e => void updateMilestone(m.id, e.target.value as Milestone['status'])}>{Object.entries(milestoneLabels).map(([value,label]) => <option key={value} value={value}>{label}</option>)}</select></article>)}{!milestones.length && <div className={styles.empty}><FolderKanban/><strong>No milestones yet</strong><span>Break the project into clear delivery stages.</span></div>}</div>
      </section>
      <section className={styles.panel}><div className={styles.panelHead}><div><span>WORK ITEMS</span><h2>Project tasks</h2></div><span>{tasks.length} tasks</span></div><div className={styles.tasks}>{tasks.map(task => <article key={task.id}><div><strong>{task.title}</strong><small>{task.reference} · {task.dueDate || 'No due date'}</small></div><span data-status={task.status}>{task.status.replaceAll('_', ' ')}</span></article>)}{!tasks.length && <div className={styles.empty}><Circle/><strong>No tasks linked</strong><span>Tasks assigned to this project will appear here.</span></div>}</div></section>
    </div>
    <section className={styles.panel}><div className={styles.panelHead}><div><span>PROJECT BRIEF</span><h2>Scope and budget</h2></div></div><p className={styles.description}>{project.description || 'No project scope has been added.'}</p><div className={styles.meta}><span>Budget <strong>{project.budgetAmount === null ? 'Not set' : new Intl.NumberFormat('en-UG', { style: 'currency', currency: project.currency, maximumFractionDigits: 0 }).format(project.budgetAmount)}</strong></span><span>Priority <strong>{project.priority}</strong></span><span>Client reference <strong>{project.clientReference || '—'}</strong></span></div></section>
  </div>
}
