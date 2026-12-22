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
  if (!canAccessAdminSection(session.role, 'enquiries')) return NextResponse.json({ error: 'You do not have access to enquiries.' }, { status: 403 })

  try {
    const collection = getFirebaseAdminDb().collection('enquiries')
    const statuses = ['new', 'under_review', 'awaiting_information', 'preparing_quotation', 'quotation_sent', 'converted', 'closed']
    const [totalSnapshot, ...statusSnapshots] = await Promise.all([
      collection.count().get(),
      ...statuses.map((status) => collection.where('status', '==', status).count().get()),
    ])
    const recentSnapshot = await collection.orderBy('createdAt', 'desc').limit(6).get()
    const recent = recentSnapshot.docs.map((doc) => {
      const data = doc.data()
      const createdAt = data.createdAt instanceof Timestamp ? data.createdAt.toDate().toISOString() : null
      return {
        id: doc.id,
        reference: typeof data.reference === 'string' && data.reference.startsWith('RSD-ENQ-') ? data.reference : `RSD-ENQ-${doc.id.slice(0, 8).toUpperCase()}`,
        name: typeof data.name === 'string' ? data.name : 'Unnamed contact',
        email: typeof data.email === 'string' ? data.email : '',
        type: data.type === 'project' ? 'project' : 'contact',
        service: typeof data.service === 'string' ? data.service : '',
        status: typeof data.status === 'string' ? data.status : 'new',
        createdAt,
      }
    })
    const byStatus = Object.fromEntries(statuses.map((status, index) => [status, statusSnapshots[index].data().count]))
    return NextResponse.json({
      total: totalSnapshot.data().count,
      new: byStatus.new ?? 0,
      active: (byStatus.under_review ?? 0) + (byStatus.awaiting_information ?? 0) + (byStatus.preparing_quotation ?? 0) + (byStatus.quotation_sent ?? 0),
      converted: byStatus.converted ?? 0,
      closed: byStatus.closed ?? 0,
      byStatus,
      recent,
    }, { headers: { 'Cache-Control': 'no-store' } })
  } catch {
    return NextResponse.json({ error: 'Dashboard enquiry metrics could not be loaded.' }, { status: 500, headers: { 'Cache-Control': 'no-store' } })
  }
}
