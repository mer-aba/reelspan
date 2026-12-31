'use client'

import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { AlertCircle, Mail, Phone, Plus, RefreshCw, Trash2, UserRound } from 'lucide-react'
import { Button } from '@/components/ui/button'
import styles from './admin-client-contacts.module.css'

type Method = { id: string; label: string; value: string; isPrimary: boolean; whatsapp?: boolean }
type Contact = { id: string; name: string; jobTitle: string; department: string; contactRole: string; isBillingContact: boolean; invoicePriority: number; emails: Method[]; phones: Method[]; preferredChannel: string; notes: string; isPrimaryContact: boolean; isActive: boolean }
const newMethod = (kind: string): Method => ({ id: kind + '-' + Date.now() + '-' + Math.random().toString(36).slice(2, 7), label: kind === 'email' ? 'Work' : 'Mobile', value: '', isPrimary: false, ...(kind === 'phone' ? { whatsapp: false } : {}) })
const blank = () => ({ name: '', jobTitle: '', department: '', contactRole: 'general', invoicePriority: 5, emails: [newMethod('email')], phones: [newMethod('phone')], preferredChannel: 'email', isBillingContact: false, isPrimaryContact: false, notes: '' })

export function AdminClientContacts({ clientId }: { clientId: string }) {
  const [contacts, setContacts] = useState<Contact[]>([])
  const [form, setForm] = useState(blank)
  const [showForm, setShowForm] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const load = useCallback(async () => {
    setLoading(true); setError('')
    try {
      const response = await fetch('/api/admin/clients/' + encodeURIComponent(clientId) + '/contacts', { cache: 'no-store' })
      const payload = await response.json() as { contacts?: Contact[]; error?: string }
      if (!response.ok) throw new Error(payload.error ?? 'Could not load contacts.')
      setContacts(payload.contacts ?? [])
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Could not load contacts.') }
    finally { setLoading(false) }
  }, [clientId])
  useEffect(() => { void load() }, [load])
  function updateMethod(kind: 'emails' | 'phones', index: number, patch: Partial<Method>) {
    setForm(current => ({ ...current, [kind]: current[kind].map((item, i) => i === index ? { ...item, ...patch } : item) }))
  }
  function addMethod(kind: 'emails' | 'phones') {
    setForm(current => ({ ...current, [kind]: [...current[kind], newMethod(kind === 'emails' ? 'email' : 'phone')] }))
  }
  function removeMethod(kind: 'emails' | 'phones', index: number) {
    setForm(current => ({ ...current, [kind]: current[kind].filter((_, i) => i !== index) }))
  }
  function edit(contact: Contact) {
    setEditingId(contact.id)
    setForm({ name: contact.name, jobTitle: contact.jobTitle, department: contact.department, contactRole: contact.contactRole || 'general', invoicePriority: contact.invoicePriority || 5, emails: contact.emails?.length ? contact.emails : [newMethod('email')], phones: contact.phones?.length ? contact.phones : [newMethod('phone')], preferredChannel: contact.preferredChannel || 'email', isBillingContact: contact.isBillingContact, isPrimaryContact: contact.isPrimaryContact, notes: contact.notes })
    setShowForm(true); setError(''); setNotice('')
  }
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setSaving(true); setError(''); setNotice('')
    const emails = form.emails.filter(item => item.value.trim()).map((item, index) => ({ ...item, value: item.value.trim(), isPrimary: item.isPrimary || (index === 0 && !form.emails.some(entry => entry.isPrimary)) }))
    const phones = form.phones.filter(item => item.value.trim()).map((item, index) => ({ ...item, value: item.value.trim(), isPrimary: item.isPrimary || (index === 0 && !form.phones.some(entry => entry.isPrimary)) }))
    if (!emails.length && !phones.length) { setError('Add at least one email address or telephone number.'); setSaving(false); return }
    try {
      const url = '/api/admin/clients/' + encodeURIComponent(clientId) + '/contacts' + (editingId ? '/' + encodeURIComponent(editingId) : '')
      const response = await fetch(url, { method: editingId ? 'PATCH' : 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...form, emails, phones }) })
      const payload = await response.json() as { contact?: Contact; error?: string }
      if (!response.ok || !payload.contact) throw new Error(payload.error ?? 'Contact could not be saved.')
      setForm(blank()); setEditingId(null); setShowForm(false); setNotice(editingId ? 'Contact details updated.' : 'Contact added to this organisation.'); await load()
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Contact could not be saved.') }
    finally { setSaving(false) }
  }
  async function deactivate(contact: Contact) {
    if (contact.isPrimaryContact || !window.confirm('Deactivate this representative?')) return
    setSaving(true); setError('')
    try {
      const response = await fetch('/api/admin/clients/' + encodeURIComponent(clientId) + '/contacts/' + encodeURIComponent(contact.id), { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ isActive: false }) })
      const payload = await response.json() as { error?: string }
      if (!response.ok) throw new Error(payload.error ?? 'Contact could not be deactivated.')
      setNotice('Representative deactivated.'); await load()
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Contact could not be deactivated.') }
    finally { setSaving(false) }
  }
  return <section className={styles.panel}>
    <header className={styles.header}><div><span>PEOPLE & COMMUNICATION</span><h2>Organisation contacts</h2><p>Keep management, accounts, project and general contacts under this client.</p></div><Button size="sm" onClick={() => { setEditingId(null); setForm(blank()); setShowForm(value => !value) }}><Plus data-icon="inline-start" />Add contact</Button></header>
    {error && <div className={styles.error}><AlertCircle />{error}</div>}{notice && <p className={styles.notice}>{notice}</p>}
    {showForm && <form className={styles.form} onSubmit={save}>
      <strong>{editingId ? 'Edit representative' : 'New representative'}</strong>
      <div className={styles.formGrid}>
        <label>Name *<input required minLength={2} maxLength={120} value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} /></label>
        <label>Job title<input value={form.jobTitle} onChange={e => setForm({ ...form, jobTitle: e.target.value })} /></label>
        <label>Department / function<input placeholder="Management, Accounts, IT…" value={form.department} onChange={e => setForm({ ...form, department: e.target.value })} /></label>
        <label>Representative role<select value={form.contactRole} onChange={e => setForm({ ...form, contactRole: e.target.value })}><option value="general">General contact</option><option value="director">Director / authorised signatory</option><option value="management">Management</option><option value="accounts">Accounts / Finance</option><option value="procurement">Procurement</option><option value="project">Project representative</option></select></label>
        <label>Invoice priority (1 highest)<input type="number" min="1" max="10" value={form.invoicePriority} onChange={e => setForm({ ...form, invoicePriority: Number(e.target.value) })} /></label>
        <div className={styles.methodGroup}><div className={styles.methodHeading}><strong>Email addresses</strong><button type="button" onClick={() => addMethod('emails')}>+ Add email</button></div>{form.emails.map((item,index)=><div className={styles.methodRow} key={item.id}><input aria-label="Email address" type="email" placeholder="name@example.com" value={item.value} onChange={e=>updateMethod('emails',index,{value:e.target.value})}/><input aria-label="Email label" placeholder="Work / Accounts" value={item.label} onChange={e=>updateMethod('emails',index,{label:e.target.value})}/><label className={styles.inlineCheck}><input type="radio" name="primary-email" checked={item.isPrimary} onChange={()=>setForm(current=>({...current,emails:current.emails.map((entry,i)=>({...entry,isPrimary:i===index}))}))}/>Primary</label>{form.emails.length>1&&<button type="button" className={styles.remove} aria-label="Remove email" onClick={()=>removeMethod('emails',index)}><Trash2/></button>}</div>)}</div>
        <div className={styles.methodGroup}><div className={styles.methodHeading}><strong>Telephone numbers</strong><button type="button" onClick={() => addMethod('phones')}>+ Add number</button></div>{form.phones.map((item,index)=><div className={styles.methodRow} key={item.id}><input aria-label="Telephone number" placeholder="+256…" value={item.value} onChange={e=>updateMethod('phones',index,{value:e.target.value})}/><input aria-label="Phone label" placeholder="Mobile / Office" value={item.label} onChange={e=>updateMethod('phones',index,{label:e.target.value})}/><label className={styles.inlineCheck}><input type="radio" name="primary-phone" checked={item.isPrimary} onChange={()=>setForm(current=>({...current,phones:current.phones.map((entry,i)=>({...entry,isPrimary:i===index}))}))}/>Primary</label><label className={styles.inlineCheck}><input type="checkbox" checked={item.whatsapp===true} onChange={e=>updateMethod('phones',index,{whatsapp:e.target.checked})}/>WhatsApp</label>{form.phones.length>1&&<button type="button" className={styles.remove} aria-label="Remove phone" onClick={()=>removeMethod('phones',index)}><Trash2/></button>}</div>)}</div>
        <label>Preferred channel<select value={form.preferredChannel} onChange={e=>setForm({...form,preferredChannel:e.target.value})}><option value="email">Email</option><option value="phone">Phone</option><option value="whatsapp">WhatsApp</option></select></label>
        <label className={styles.check}><input type="checkbox" checked={form.isPrimaryContact} onChange={e=>setForm({...form,isPrimaryContact:e.target.checked})}/>Primary organisation contact</label>
        <label className={styles.check}><input type="checkbox" checked={form.isBillingContact} onChange={e=>setForm({...form,isBillingContact:e.target.checked})}/>Authorised billing / invoice recipient</label>
        <label className={styles.wide}>Internal notes<textarea rows={2} value={form.notes} onChange={e=>setForm({...form,notes:e.target.value})}/></label>
      </div>
      <div className={styles.actions}><Button type="button" variant="outline" onClick={()=>{setShowForm(false);setEditingId(null);setForm(blank())}}>Cancel</Button><Button type="submit" disabled={saving}>{saving?'Saving…':editingId?'Save changes':'Save contact'}</Button></div>
    </form>}
    <div className={styles.list}>{loading?<p className={styles.empty}><RefreshCw/>Loading contacts…</p>:contacts.length?contacts.map(contact=><article className={styles.contact} key={contact.id}><span className={styles.avatar}><UserRound/></span><div className={styles.info}><strong>{contact.name}{contact.isPrimaryContact&&<em>Primary</em>}</strong><span>{[contact.jobTitle,contact.department,contact.contactRole].filter(Boolean).join(' · ')||'Organisation contact'}</span>{contact.isBillingContact&&<em>Billing contact · Priority {contact.invoicePriority}</em>}<div className={styles.methods}>{contact.emails.map(item=><a key={item.id} href={'mailto:'+item.value}><Mail/>{item.value}<small>{item.label}{item.isPrimary?' · Primary':''}</small></a>)}{contact.phones.map(item=><a key={item.id} href={'tel:'+item.value}><Phone/>{item.value}<small>{item.label}{item.isPrimary?' · Primary':''}{item.whatsapp?' · WhatsApp':''}</small></a>)}</div>{contact.notes&&<p>{contact.notes}</p>}</div><div className={styles.actions}><Button size="sm" variant="outline" onClick={()=>edit(contact)}>Edit</Button>{!contact.isPrimaryContact&&contact.isActive&&<Button size="sm" variant="outline" disabled={saving} onClick={()=>void deactivate(contact)}>Deactivate</Button>}</div></article>):<p className={styles.empty}><UserRound/>No contacts have been added yet.</p>}</div>
  </section>
}
