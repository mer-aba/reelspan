'use client'

import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import {
  AlertCircle, ArrowLeft, CalendarDays, CheckCircle2, Circle, ClipboardList,
  FileText, FolderKanban, History, MessageSquare, Plus, RefreshCw, Save,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import styles from './admin-project-detail.module.css'

type Project = {
  id: string; reference: string; clientId: string; clientReference: string; organisation: string
  name: string; description: string; status: string; priority: string; managerUid: string
  startDate: string; targetDate: string; budgetAmount: number | null; currency: string
  createdAt?: string | null; updatedAt?: string | null
}
type Milestone = { id: string; title: string; description: string; dueDate: string; status: 'not_started' | 'in_progress' | 'blocked' | 'completed' }
type Task = { id: string; reference: string; title: string; description: string; status: string; dueDate: string; priority: string; assigneeUid: string }
type Member = { uid: string; displayName: string; email: string; role: string }
type TimelineEntry = { id: string; kind: 'activity' | 'note'; type: string; summary: string; actorName: string; createdAt: string | null }
type Client = { id: string; reference: string; name: string; email: string }
type WorkspacePayload = { project: Project; client: Client | null; milestones: Milestone[]; tasks: Task[]; timeline: TimelineEntry[]; error?: string }

const projectStatuses = [
  ['planning', 'Planning'], ['in_progress', 'In progress'], ['on_hold', 'On hold'],
  ['review', 'Review'], ['completed', 'Completed'], ['cancelled', 'Cancelled'],
]
const priorities = [['low', 'Low'], ['normal', 'Normal'], ['high', 'High'], ['urgent', 'Urgent']]
const milestoneStatuses: { value: Milestone['status']; label: string }[] = [
  { value: 'not_started', label: 'Not started' }, { value: 'in_progress', label: 'In progress' },
  { value: 'blocked', label: 'Blocked' }, { value: 'completed', label: 'Completed' },
]
const taskStatuses = ['todo', 'in_progress', 'in_review', 'blocked', 'completed']
const dateLabel = (value?: string | null) => value ? new Intl.DateTimeFormat('en-UG', { dateStyle: 'medium' }).format(new Date(value + (value.length === 10 ? 'T12:00:00' : ''))) : 'Not set'
const timeLabel = (value?: string | null) => value ? new Intl.DateTimeFormat('en-UG', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value)) : 'Date unavailable'

export function AdminProjectDetail({ id }: { id: string }) {
  const router = useRouter()
  const [project, setProject] = useState<Project | null>(null)
  const [client, setClient] = useState<Client | null>(null)
  const [milestones, setMilestones] = useState<Milestone[]>([])
  const [tasks, setTasks] = useState<Task[]>([])
  const [timeline, setTimeline] = useState<TimelineEntry[]>([])
  const [members, setMembers] = useState<Member[]>([])
  const [tab, setTab] = useState<'overview' | 'milestones' | 'deliverables' | 'activity'>('overview')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [showMilestoneForm, setShowMilestoneForm] = useState(false)
  const [showTaskForm, setShowTaskForm] = useState(false)
  const [editingMilestone, setEditingMilestone] = useState<string | null>(null)
  const [milestoneForm, setMilestoneForm] = useState({ title: '', description: '', dueDate: '' })
  const [taskForm, setTaskForm] = useState({ title: '', description: '', dueDate: '', priority: 'normal', assigneeUid: '' })
  const [note, setNote] = useState('')
  const [fields, setFields] = useState({ name: '', description: '', status: 'planning', priority: 'normal', managerUid: '', startDate: '', targetDate: '', budgetAmount: '', currency: 'UGX' })

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const [response, teamResponse] = await Promise.all([
        fetch('/api/admin/projects/' + encodeURIComponent(id), { cache: 'no-store' }),
        fetch('/api/admin/team', { cache: 'no-store' }),
      ])
      const payload = await response.json() as WorkspacePayload
      if (!response.ok || !payload.project) throw new Error(payload.error ?? 'Project workspace could not be loaded.')
      setProject(payload.project)
      setClient(payload.client ?? null)
      setMilestones(payload.milestones ?? [])
      setTasks(payload.tasks ?? [])
      setTimeline(payload.timeline ?? [])
      setFields({
        name: payload.project.name, description: payload.project.description,
        status: payload.project.status, priority: payload.project.priority,
        managerUid: payload.project.managerUid || '', startDate: payload.project.startDate || '',
        targetDate: payload.project.targetDate || '',
        budgetAmount: payload.project.budgetAmount === null ? '' : String(payload.project.budgetAmount),
        currency: payload.project.currency || 'UGX',
      })
      if (teamResponse.ok) {
        const team = await teamResponse.json() as { members?: Member[] }
        setMembers(team.members ?? [])
      } else {
        setMembers([])
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Project workspace could not be loaded.')
    } finally {
      setLoading(false)
    }
  }, [id])

  useEffect(() => { void load() }, [load])

  const milestoneProgress = useMemo(() => milestones.length
    ? Math.round(milestones.filter(item => item.status === 'completed').length / milestones.length * 100)
    : 0, [milestones])
  const taskProgress = useMemo(() => tasks.length
    ? Math.round(tasks.filter(item => item.status === 'completed').length / tasks.length * 100)
    : 0, [tasks])

  async function saveProject(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSaving(true); setError(''); setNotice('')
    try {
      // Project managers cannot reassign the manager field; omit it unless the team directory is available to an administrator.
      const { managerUid, ...editableFields } = fields
      const changes = members.length > 0 ? fields : editableFields
      const response = await fetch('/api/admin/projects/' + encodeURIComponent(id), {
        method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(changes),
      })
      const payload = await response.json() as { project?: Project; error?: string }
      if (!response.ok || !payload.project) throw new Error(payload.error ?? 'Project details could not be saved.')
      setProject(payload.project)
      setNotice('Project details saved.')
      await load()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Project details could not be saved.')
    } finally {
      setSaving(false)
    }
  }

  async function createMilestone(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSaving(true); setError(''); setNotice('')
    try {
      const response = await fetch('/api/admin/projects/' + encodeURIComponent(id) + '/milestones', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(milestoneForm),
      })
      const payload = await response.json() as { error?: string }
      if (!response.ok) throw new Error(payload.error ?? 'Milestone could not be created.')
      setMilestoneForm({ title: '', description: '', dueDate: '' })
      setShowMilestoneForm(false)
      setNotice('Milestone created.')
      await load()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Milestone could not be created.')
    } finally {
      setSaving(false)
    }
  }

  async function updateMilestone(milestoneId: string, patch: Partial<Milestone>) {
    setSaving(true); setError(''); setNotice('')
    try {
      const response = await fetch('/api/admin/projects/' + encodeURIComponent(id) + '/milestones', {
        method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ milestoneId, ...patch }),
      })
      const payload = await response.json() as { milestone?: Milestone; error?: string }
      if (!response.ok || !payload.milestone) throw new Error(payload.error ?? 'Milestone could not be updated.')
      setMilestones(items => items.map(item => item.id === milestoneId ? { ...item, ...payload.milestone } : item))
      setEditingMilestone(null)
      setNotice('Milestone updated.')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Milestone could not be updated.')
    } finally {
      setSaving(false)
    }
  }

  async function createDeliverable(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSaving(true); setError(''); setNotice('')
    try {
      const response = await fetch('/api/admin/tasks', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...taskForm, projectId: id }),
      })
      const payload = await response.json() as { error?: string }
      if (!response.ok) throw new Error(payload.error ?? 'Deliverable could not be created.')
      setTaskForm({ title: '', description: '', dueDate: '', priority: 'normal', assigneeUid: '' })
      setShowTaskForm(false)
      setNotice('Deliverable added to the project.')
      await load()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Deliverable could not be created.')
    } finally {
      setSaving(false)
    }
  }

  async function updateTask(taskId: string, patch: { status?: string; assigneeUid?: string }) {
    setSaving(true); setError(''); setNotice('')
    try {
      const response = await fetch('/api/admin/tasks', {
        method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: taskId, ...patch }),
      })
      const payload = await response.json() as { error?: string }
      if (!response.ok) throw new Error(payload.error ?? 'Deliverable could not be updated.')
      setNotice('Deliverable updated.')
      await load()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Deliverable could not be updated.')
    } finally {
      setSaving(false)
    }
  }

  async function addNote(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSaving(true); setError(''); setNotice('')
    try {
      const response = await fetch('/api/admin/projects/' + encodeURIComponent(id) + '/notes', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ body: note }),
      })
      const payload = await response.json() as { error?: string }
      if (!response.ok) throw new Error(payload.error ?? 'Project note could not be saved.')
      setNote('')
      setNotice('Internal note added.')
      await load()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Project note could not be saved.')
    } finally {
      setSaving(false)
    }
  }

  if (loading && !project) return <div className={styles.loading}>Loading project workspace…</div>
  if (!project) return <div className={styles.error} role="alert">{error || 'Project not found.'}<Button variant="outline" onClick={() => router.push('/admin/projects')}>Back to projects</Button></div>

  const currency = new Intl.NumberFormat('en-UG', { style: 'currency', currency: project.currency, maximumFractionDigits: 0 })
  return (
    <div className={styles.wrap}>
      <Link href="/admin/projects" className={styles.back}><ArrowLeft size={16}/>Back to projects</Link>
      <header className={styles.header}>
        <div><span>{project.reference} · PROJECT WORKSPACE</span><h1>{project.name}</h1><p>{project.organisation || 'Client organisation'}{client?.reference ? ' · ' + client.reference : ''}</p></div>
        <Button variant="outline" onClick={() => void load()} disabled={loading}><RefreshCw size={15}/>Refresh</Button>
      </header>
      {error && <div className={styles.error} role="alert"><AlertCircle size={17}/>{error}</div>}
      {notice && <div className={styles.notice} role="status"><CheckCircle2 size={16}/>{notice}</div>}

      <section className={styles.metrics}>
        <article><span>MILESTONE PROGRESS</span><strong>{milestoneProgress}%</strong><div className={styles.track}><i style={{ width: milestoneProgress + '%' }}/></div><small>{milestones.filter(item => item.status === 'completed').length} / {milestones.length} milestones complete</small></article>
        <article><span>DELIVERABLES COMPLETE</span><strong>{taskProgress}%</strong><div className={styles.track}><i style={{ width: taskProgress + '%' }}/></div><small>{tasks.filter(item => item.status === 'completed').length} / {tasks.length} tasks complete</small></article>
        <article><span>PROJECT TARGET</span><strong>{dateLabel(project.targetDate)}</strong><small>{project.startDate ? 'Started ' + dateLabel(project.startDate) : 'Start date not set'}</small></article>
        <article><span>PROJECT BUDGET</span><strong>{project.budgetAmount === null ? 'Not set' : currency.format(project.budgetAmount)}</strong><small>{project.priority} priority · {project.status.replaceAll('_', ' ')}</small></article>
      </section>

      <nav className={styles.tabs} aria-label="Project workspace sections">
        {([
          ['overview', 'Overview', FileText], ['milestones', 'Milestones', CalendarDays],
          ['deliverables', 'Deliverables', ClipboardList], ['activity', 'Activity & notes', History],
        ] as const).map(([value, label, Icon]) => (
          <button key={value} type="button" className={tab === value ? styles.activeTab : ''} aria-current={tab === value ? 'page' : undefined} onClick={() => setTab(value)}><Icon size={15}/>{label}</button>
        ))}
      </nav>

      {tab === 'overview' && (
        <div className={styles.overviewGrid}>
          <form className={styles.panel} onSubmit={saveProject}>
            <div className={styles.panelHead}><div><span>PROJECT CONFIGURATION</span><h2>Project details</h2></div><Button type="submit" disabled={saving}><Save size={15}/>{saving ? 'Saving…' : 'Save changes'}</Button></div>
            <div className={styles.fields}>
              <label>Project name<input required minLength={3} maxLength={160} value={fields.name} onChange={event => setFields({ ...fields, name: event.target.value })}/></label>
              <label>Project status<select value={fields.status} onChange={event => setFields({ ...fields, status: event.target.value })}>{projectStatuses.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
              <label>Priority<select value={fields.priority} onChange={event => setFields({ ...fields, priority: event.target.value })}>{priorities.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
              {members.length > 0 && <label>Project manager<select value={fields.managerUid} onChange={event => setFields({ ...fields, managerUid: event.target.value })}><option value="">Unassigned</option>{members.map(member => <option key={member.uid} value={member.uid}>{member.displayName || member.email}</option>)}</select></label>}
              <label>Start date<input type="date" value={fields.startDate} onChange={event => setFields({ ...fields, startDate: event.target.value })}/></label>
              <label>Target date<input type="date" value={fields.targetDate} onChange={event => setFields({ ...fields, targetDate: event.target.value })}/></label>
              <label>Budget<input type="number" min="0" step="0.01" value={fields.budgetAmount} onChange={event => setFields({ ...fields, budgetAmount: event.target.value })}/></label>
              <label>Currency<select value={fields.currency} onChange={event => setFields({ ...fields, currency: event.target.value })}><option value="UGX">UGX</option><option value="USD">USD</option></select></label>
              <label className={styles.wide}>Scope / description<textarea rows={6} maxLength={5000} value={fields.description} onChange={event => setFields({ ...fields, description: event.target.value })}/></label>
            </div>
            <div className={styles.clientLink}>{client ? <><span>CLIENT</span><Link href={'/admin/clients/' + encodeURIComponent(client.id)}>{client.name} · {client.reference}</Link><a href={'mailto:' + client.email}>Contact client</a></> : <span>Client relationship: {project.clientReference || 'Not available'}</span>}</div>
          </form>
          <aside className={styles.panel}>
            <div className={styles.panelHead}><div><span>DELIVERY SNAPSHOT</span><h2>At a glance</h2></div></div>
            <div className={styles.snapshot}><span>Milestones</span><strong>{milestones.length}</strong></div>
            <div className={styles.snapshot}><span>Deliverables</span><strong>{tasks.length}</strong></div>
            <div className={styles.snapshot}><span>Blocked work</span><strong>{tasks.filter(item => item.status === 'blocked').length + milestones.filter(item => item.status === 'blocked').length}</strong></div>
            <div className={styles.snapshot}><span>Last updated</span><strong>{timeLabel(project.updatedAt)}</strong></div>
            <p className={styles.helper}>Milestone progress and deliverable completion are tracked separately to make project health easier to understand.</p>
          </aside>
        </div>
      )}

      {tab === 'milestones' && (
        <section className={styles.panel}>
          <div className={styles.panelHead}><div><span>PROJECT PLAN</span><h2>Milestones</h2></div><Button onClick={() => setShowMilestoneForm(value => !value)}><Plus size={15}/>Add milestone</Button></div>
          {showMilestoneForm && <form className={styles.inlineForm} onSubmit={createMilestone}>
            <label>Milestone title *<input required minLength={2} maxLength={160} value={milestoneForm.title} onChange={event => setMilestoneForm({ ...milestoneForm, title: event.target.value })}/></label>
            <label>Description<textarea rows={2} maxLength={2000} value={milestoneForm.description} onChange={event => setMilestoneForm({ ...milestoneForm, description: event.target.value })}/></label>
            <label>Due date<input type="date" value={milestoneForm.dueDate} onChange={event => setMilestoneForm({ ...milestoneForm, dueDate: event.target.value })}/></label>
            <div><Button type="button" variant="outline" onClick={() => setShowMilestoneForm(false)}>Cancel</Button><Button type="submit" disabled={saving}>{saving ? 'Creating…' : 'Create milestone'}</Button></div>
          </form>}
          <div className={styles.records}>
            {milestones.map(item => <article key={item.id}>
              {editingMilestone === item.id ? <form className={styles.editMilestone} onSubmit={event => { event.preventDefault(); void updateMilestone(item.id, { title: item.title, description: item.description, dueDate: item.dueDate }) }}>
                <input aria-label="Milestone title" value={item.title} onChange={event => setMilestones(items => items.map(value => value.id === item.id ? { ...value, title: event.target.value } : value))}/>
                <textarea aria-label="Milestone description" rows={2} value={item.description} onChange={event => setMilestones(items => items.map(value => value.id === item.id ? { ...value, description: event.target.value } : value))}/>
                <input aria-label="Milestone due date" type="date" value={item.dueDate} onChange={event => setMilestones(items => items.map(value => value.id === item.id ? { ...value, dueDate: event.target.value } : value))}/>
                <div><Button type="button" size="sm" variant="outline" onClick={() => { setEditingMilestone(null); void load() }}>Cancel</Button><Button type="submit" size="sm" disabled={saving}>Save</Button></div>
              </form> : <>
                <div className={styles.recordIcon}>{item.status === 'completed' ? <CheckCircle2/> : item.status === 'blocked' ? <AlertCircle/> : <Circle/>}</div>
                <div className={styles.recordBody}><strong>{item.title}</strong>{item.description && <p>{item.description}</p>}<small><CalendarDays size={13}/>{dateLabel(item.dueDate)}</small></div>
                <div className={styles.recordActions}><select aria-label={'Milestone status for ' + item.title} disabled={saving} value={item.status} onChange={event => void updateMilestone(item.id, { status: event.target.value as Milestone['status'] })}>{milestoneStatuses.map(status => <option key={status.value} value={status.value}>{status.label}</option>)}</select><Button size="sm" variant="outline" disabled={saving} onClick={() => setEditingMilestone(item.id)}>Edit</Button></div>
              </>}
            </article>)}
            {!milestones.length && <div className={styles.empty}><CalendarDays/><strong>No milestones yet</strong><span>Define the key phases and acceptance points for this project.</span></div>}
          </div>
        </section>
      )}

      {tab === 'deliverables' && (
        <section className={styles.panel}>
          <div className={styles.panelHead}><div><span>DELIVERY WORK QUEUE</span><h2>Deliverables & tasks</h2></div><Button onClick={() => setShowTaskForm(value => !value)}><Plus size={15}/>Add deliverable</Button></div>
          {showTaskForm && <form className={styles.inlineForm} onSubmit={createDeliverable}>
            <label>Deliverable title *<input required minLength={3} maxLength={180} value={taskForm.title} onChange={event => setTaskForm({ ...taskForm, title: event.target.value })}/></label>
            <label>Description<textarea rows={2} maxLength={3000} value={taskForm.description} onChange={event => setTaskForm({ ...taskForm, description: event.target.value })}/></label>
            <label>Due date<input type="date" value={taskForm.dueDate} onChange={event => setTaskForm({ ...taskForm, dueDate: event.target.value })}/></label>
            <label>Priority<select value={taskForm.priority} onChange={event => setTaskForm({ ...taskForm, priority: event.target.value })}>{priorities.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
            {members.length > 0 && <label>Assign to<select value={taskForm.assigneeUid} onChange={event => setTaskForm({ ...taskForm, assigneeUid: event.target.value })}><option value="">Assign to me</option>{members.map(member => <option key={member.uid} value={member.uid}>{member.displayName || member.email}</option>)}</select></label>}
            <div><Button type="button" variant="outline" onClick={() => setShowTaskForm(false)}>Cancel</Button><Button type="submit" disabled={saving}>{saving ? 'Creating…' : 'Create deliverable'}</Button></div>
          </form>}
          <div className={styles.records}>
            {tasks.map(task => <article key={task.id}>
              <div className={styles.recordIcon}><ClipboardList/></div>
              <div className={styles.recordBody}><strong>{task.title}</strong><p>{task.description || task.reference}</p><small><CalendarDays size={13}/>{task.dueDate ? 'Due ' + dateLabel(task.dueDate) : 'No due date'} · {task.priority} priority</small></div>
              <div className={styles.recordActions}><select aria-label={'Deliverable status for ' + task.title} disabled={saving} value={task.status} onChange={event => void updateTask(task.id, { status: event.target.value })}>{taskStatuses.map(status => <option key={status} value={status}>{status.replaceAll('_', ' ')}</option>)}</select>{members.length > 0 && <select aria-label={'Assignee for ' + task.title} disabled={saving} value={task.assigneeUid} onChange={event => void updateTask(task.id, { assigneeUid: event.target.value })}><option value="">Unassigned</option>{members.map(member => <option key={member.uid} value={member.uid}>{member.displayName || member.email}</option>)}</select>}</div>
            </article>)}
            {!tasks.length && <div className={styles.empty}><ClipboardList/><strong>No deliverables yet</strong><span>Add project deliverables here. They will also appear in the central Tasks work queue.</span></div>}
          </div>
        </section>
      )}

      {tab === 'activity' && (
        <div className={styles.activityGrid}>
          <section className={styles.panel}>
            <div className={styles.panelHead}><div><span>INTERNAL COMMUNICATION</span><h2>Project notes</h2></div><MessageSquare size={18}/></div>
            <form className={styles.noteForm} onSubmit={addNote}><label htmlFor="project-note">Add an internal note</label><textarea id="project-note" required minLength={2} maxLength={4000} rows={4} value={note} onChange={event => setNote(event.target.value)} placeholder="Record a decision, client update, blocker or handover detail…"/><Button type="submit" disabled={saving || note.trim().length < 2}>{saving ? 'Saving…' : 'Add note'}</Button></form>
            <div className={styles.noteList}>{timeline.filter(entry => entry.kind === 'note').map(entry => <article key={entry.id}><p>{entry.summary}</p><small>{entry.actorName || 'Team member'} · {timeLabel(entry.createdAt)}</small></article>)}{!timeline.some(entry => entry.kind === 'note') && <div className={styles.empty}>No internal notes yet.</div>}</div>
          </section>
          <section className={styles.panel}>
            <div className={styles.panelHead}><div><span>AUDIT TRAIL</span><h2>Project activity</h2></div><History size={18}/></div>
            <div className={styles.timeline}>{timeline.filter(entry => entry.kind === 'activity').map(entry => <article key={entry.id}><span className={styles.timelineDot}/><div><strong>{entry.summary}</strong><small>{entry.actorName || 'Team member'} · {timeLabel(entry.createdAt)}</small><span>{entry.type.replaceAll('.', ' ').replaceAll('_', ' ')}</span></div></article>)}{!timeline.some(entry => entry.kind === 'activity') && <div className={styles.empty}>Project changes will be recorded here.</div>}</div>
          </section>
        </div>
      )}
    </div>
  )
}
