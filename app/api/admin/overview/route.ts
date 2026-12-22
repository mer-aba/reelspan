import { NextResponse } from 'next/server'
import { Timestamp } from 'firebase-admin/firestore'
import { getFirebaseAdminDb } from '@/lib/firebase/admin'
import { getCurrentAdminSession } from '@/lib/admin/auth'
import { canAccessAdminSection } from '@/lib/admin/permissions'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function GET() {
  const session = await getCurrentAdminSession()
  if (!session) return NextResponse.json({ error: 'Authentication required.' }, { status: 401 })
  const db = getFirebaseAdminDb()
  const accessible = ['enquiries','leads','clients','projects','tasks','quotations','invoices'].filter(section => canAccessAdminSection(session.role, section as Parameters<typeof canAccessAdminSection>[1]))
  if (!accessible.length) return NextResponse.json({ error: 'You do not have access to dashboard metrics.' }, { status: 403 })
  try {
    const count = async (section: string, collection: string) => canAccessAdminSection(session.role, section as Parameters<typeof canAccessAdminSection>[1]) ? (await db.collection(collection).count().get()).data().count : null
    const [enquiryCount, newEnquiries, activeEnquiries, convertedEnquiries, recentSnapshot, leads, clients, projects, tasks, quotations, invoices] = await Promise.all([
      canAccessAdminSection(session.role, 'enquiries') ? db.collection('enquiries').count().get() : null,
      canAccessAdminSection(session.role, 'enquiries') ? db.collection('enquiries').where('status','==','new').count().get() : null,
      canAccessAdminSection(session.role, 'enquiries') ? db.collection('enquiries').where('status','in',['under_review','awaiting_information','preparing_quotation','quotation_sent']).count().get() : null,
      canAccessAdminSection(session.role, 'enquiries') ? db.collection('enquiries').where('status','==','converted').count().get() : null,
      canAccessAdminSection(session.role, 'enquiries') ? db.collection('enquiries').orderBy('createdAt','desc').limit(6).get() : null,
      count('leads','leads'), count('clients','clients'), count('projects','projects'), count('tasks','tasks'), count('quotations','quotations'), count('invoices','invoices'),
    ])
    const recent = recentSnapshot?.docs.map(doc => {
      const data = doc.data()
      return { id: doc.id, reference: typeof data.reference === 'string' && data.reference.startsWith('RSD-ENQ-') ? data.reference : 'RSD-ENQ-'+doc.id.slice(0,8).toUpperCase(), name: typeof data.name === 'string' ? data.name : 'Unnamed contact', email: typeof data.email === 'string' ? data.email : '', type: data.type === 'project' ? 'project' : 'contact', service: typeof data.service === 'string' ? data.service : '', status: typeof data.status === 'string' ? data.status : 'new', createdAt: data.createdAt instanceof Timestamp ? data.createdAt.toDate().toISOString() : null }
    }) ?? []
    return NextResponse.json({
      total: enquiryCount?.data().count ?? null,
      new: newEnquiries?.data().count ?? null,
      active: activeEnquiries?.data().count ?? null,
      converted: convertedEnquiries?.data().count ?? null,
      recent,
      canViewEnquiries: canAccessAdminSection(session.role, 'enquiries'),
      counts: { leads, clients, projects, tasks, quotations, invoices },
    }, { headers: { 'Cache-Control': 'no-store' } })
  } catch {
    return NextResponse.json({ error: 'Dashboard metrics could not be loaded.' }, { status: 500, headers: { 'Cache-Control': 'no-store' } })
  }
}
