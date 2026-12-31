'use client'

import { useCallback, useEffect, useState, type FormEvent } from 'react'
import Link from 'next/link'
import { AlertCircle, FolderKanban, Plus, RefreshCw } from 'lucide-react'
import { Button } from '@/components/ui/button'
import styles from './admin-projects.module.css'

type Client = { id: string; reference: string; name: string; organisation: string }
type Project = { id: string; reference: string; clientId: string; organisation: string; name: string; status: string; priority: string; targetDate: string; currency: string; budgetAmount: number | null; managerUid: string }
type Member = { uid: string; displayName: string; email: string; role: string }
const blank = { clientId: '', name: '', description: '', status: 'planning', priority: 'normal', startDate: '', targetDate: '', budgetAmount: '', currency: 'UGX', managerUid: '' }
const labels: Record<string,string> = { planning: 'Planning', in_progress: 'In progress', on_hold: 'On hold', review: 'Review', completed: 'Completed', cancelled: 'Cancelled' }
export function AdminProjects() {
  const [projects,setProjects] = useState<Project[]>([])
  const [clients,setClients] = useState<Client[]>([])
  const [members,setMembers] = useState<Member[]>([])
  const [open,setOpen] = useState(false)
  const [form,setForm] = useState(blank)
  const [loading,setLoading] = useState(true)
  const [saving,setSaving] = useState(false)
  const [error,setError] = useState('')
  const load = useCallback(async () => {
    setLoading(true); setError('')
    try {
      const [pr,cl,tm] = await Promise.all([fetch('/api/admin/projects',{cache:'no-store'}),fetch('/api/admin/clients',{cache:'no-store'}),fetch('/api/admin/team',{cache:'no-store'})])
      const [p,c] = await Promise.all([pr.json() as Promise<{projects?:Project[];error?:string}>,cl.json() as Promise<{clients?:Client[];error?:string}>])
      if (!pr.ok || !cl.ok) throw new Error(p.error ?? c.error ?? 'Could not load project data.')
      setProjects(p.projects ?? []); setClients(c.clients ?? []); if(tm.ok){const t=await tm.json() as {members?:Member[]};setMembers(t.members??[])}else setMembers([])
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not load project data.') }
    finally { setLoading(false) }
  },[])
  useEffect(()=>{void load()},[load])
  async function updateProject(id:string,patch:Record<string,string>) {
    setSaving(true);setError('')
    try { const response=await fetch('/api/admin/projects',{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify({id,...patch})});const payload=await response.json() as {project?:Partial<Project>;error?:string};if(!response.ok)throw new Error(payload.error??'Project could not be updated.');setProjects(items=>items.map(item=>item.id===id?{...item,...payload.project}:item)) } catch(e){setError(e instanceof Error?e.message:'Project could not be updated.')} finally{setSaving(false)}
  }
  async function submit(event:FormEvent<HTMLFormElement>) {
    event.preventDefault(); setSaving(true); setError('')
    try {
      const response=await fetch('/api/admin/projects',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(form)})
      const payload=await response.json() as {error?:string}
      if(!response.ok) throw new Error(payload.error ?? 'Project could not be created.')
      setForm(blank);setOpen(false);await load()
    } catch(e){setError(e instanceof Error?e.message:'Project could not be created.')}
    finally{setSaving(false)}
  }
  return <div className={styles.wrap}>
    <div className={styles.toolbar}><span>{loading?'Loading…':`${projects.length} projects`}</span><Button variant="outline" onClick={()=>void load()} disabled={loading}><RefreshCw data-icon="inline-start"/>Refresh</Button><Button onClick={()=>setOpen(v=>!v)}><Plus data-icon="inline-start"/>New project</Button></div>
    {error&&<p className={styles.error} role="alert"><AlertCircle/>{error}</p>}
    {open&&<form className={styles.form} onSubmit={submit}><h2>Start a client project</h2><div className={styles.grid}>
      <label>Client organisation *<select required value={form.clientId} onChange={e=>setForm({...form,clientId:e.target.value})}><option value="">Select organisation</option>{clients.map(c=><option key={c.id} value={c.id}>{c.organisation||c.name} · {c.reference}</option>)}</select></label>
      <label>Project name *<input required minLength={3} value={form.name} onChange={e=>setForm({...form,name:e.target.value})}/></label>
      {members.length>0&&<label>Project manager<select value={form.managerUid} onChange={e=>setForm({...form,managerUid:e.target.value})}><option value="">Assign to me</option>{members.map(m=><option key={m.uid} value={m.uid}>{m.displayName||m.email}</option>)}</select></label>}
      <label>Status<select value={form.status} onChange={e=>setForm({...form,status:e.target.value})}><option value="planning">Planning</option><option value="in_progress">In progress</option><option value="on_hold">On hold</option><option value="review">Review</option></select></label>
      <label>Priority<select value={form.priority} onChange={e=>setForm({...form,priority:e.target.value})}><option value="low">Low</option><option value="normal">Normal</option><option value="high">High</option><option value="urgent">Urgent</option></select></label>
      <label>Start date<input type="date" value={form.startDate} onChange={e=>setForm({...form,startDate:e.target.value})}/></label>
      <label>Target date<input type="date" value={form.targetDate} onChange={e=>setForm({...form,targetDate:e.target.value})}/></label>
      <label>Budget<input type="number" min="0" step="0.01" value={form.budgetAmount} onChange={e=>setForm({...form,budgetAmount:e.target.value})}/></label>
      <label>Currency<select value={form.currency} onChange={e=>setForm({...form,currency:e.target.value})}><option value="UGX">UGX</option><option value="USD">USD</option></select></label>
      <label className={styles.full}>Scope / description<textarea rows={4} value={form.description} onChange={e=>setForm({...form,description:e.target.value})}/></label>
    </div><footer><Button type="button" variant="outline" onClick={()=>setOpen(false)}>Cancel</Button><Button type="submit" disabled={saving}>{saving?'Creating…':'Create project'}</Button></footer></form>}
    <div className={styles.cards}>{projects.map(p=><article key={p.id}><div><span>{p.reference}</span><select aria-label={'Project status for '+p.name} disabled={saving} value={p.status} onChange={e=>void updateProject(p.id,{status:e.target.value})}>{Object.entries(labels).map(([value,label])=><option key={value} value={value}>{label}</option>)}</select></div><h3><Link href={'/admin/projects/' + encodeURIComponent(p.id)}>{p.name}</Link></h3><p>{p.organisation||'Client organisation'}</p>{members.length>0&&<label className={styles.manager}>Project manager<select aria-label={'Project manager for '+p.name} disabled={saving} value={p.managerUid||''} onChange={e=>void updateProject(p.id,{managerUid:e.target.value})}><option value="">Unassigned</option>{members.map(m=><option key={m.uid} value={m.uid}>{m.displayName||m.email}</option>)}</select></label>}<footer><select aria-label={'Priority for '+p.name} disabled={saving} value={p.priority} onChange={e=>void updateProject(p.id,{priority:e.target.value})}><option value='low'>Low priority</option><option value='normal'>Normal priority</option><option value='high'>High priority</option><option value='urgent'>Urgent priority</option></select><span>{p.targetDate?new Date(p.targetDate).toLocaleDateString('en-UG'):'No target date'}</span><strong>{p.budgetAmount===null?'Budget not set':new Intl.NumberFormat('en-UG',{style:'currency',currency:p.currency,maximumFractionDigits:0}).format(p.budgetAmount)}</strong></footer></article>)}
    {!loading&&projects.length===0&&<div className={styles.empty}><FolderKanban/><strong>No projects yet</strong><p>Create a project under a client organisation. Each organisation can have multiple projects.</p></div>}</div>
  </div>
}
