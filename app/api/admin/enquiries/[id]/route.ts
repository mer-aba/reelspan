import { NextResponse } from 'next/server'
import { Timestamp } from 'firebase-admin/firestore'
import { getFirebaseAdminDb } from '@/lib/firebase/admin'
import { getCurrentAdminSession } from '@/lib/admin/auth'
import { canAccessAdminSection } from '@/lib/admin/permissions'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await getCurrentAdminSession()
  if (!session) return NextResponse.json({ error: 'Authentication required.' }, { status: 401 })
  if (!canAccessAdminSection(session.role, 'enquiries')) return NextResponse.json({ error: 'You do not have access to enquiries.' }, { status: 403 })

  const { id } = await params
  if (!id || id.length > 128 || id.includes('/')) return NextResponse.json({ error: 'Invalid enquiry reference.' }, { status: 400 })

  try {
    const document = await getFirebaseAdminDb().collection('enquiries').doc(id).get()
    if (!document.exists) return NextResponse.json({ error: 'Enquiry not found.' }, { status: 404 })
    const data = document.data() ?? {}
    const timestamp = (value: unknown) => value instanceof Timestamp ? value.toDate().toISOString() : null
    const enquiry = {
      id: document.id,
      reference: typeof data.reference === 'string' && data.reference.startsWith('RSD-ENQ-') ? data.reference : `RSD-ENQ-${document.id.slice(0, 8).toUpperCase()}`,
      type: data.type === 'project' ? 'project' : 'contact',
      name: typeof data.name === 'string' ? data.name : 'Unnamed contact',
      email: typeof data.email === 'string' ? data.email : '',
      organisation: typeof data.organisation === 'string' ? data.organisation : '',
      telephone: typeof data.telephone === 'string' ? data.telephone : '',
      topic: typeof data.topic === 'string' ? data.topic : '',
      subject: typeof data.subject === 'string' ? data.subject : '',
      service: typeof data.service === 'string' ? data.service : '',
      description: typeof data.description === 'string' ? data.description : '',
      objective: typeof data.objective === 'string' ? data.objective : '',
      budget: typeof data.budget === 'string' ? data.budget : '',
      timeline: typeof data.timeline === 'string' ? data.timeline : '',
      country: typeof data.country === 'string' ? data.country : '',
      website: typeof data.website === 'string' ? data.website : '',
      message: typeof data.message === 'string' ? data.message : '',
      status: typeof data.status === 'string' ? data.status : 'new',
      clientId: typeof data.clientId === 'string' ? data.clientId : null,
      clientReference: typeof data.clientReference === 'string' ? data.clientReference : null,
      createdAt: timestamp(data.createdAt),
      updatedAt: timestamp(data.updatedAt),
    }
    return NextResponse.json({ enquiry }, { headers: { 'Cache-Control': 'no-store' } })
  } catch {
    return NextResponse.json({ error: 'Enquiry details could not be loaded.' }, { status: 500, headers: { 'Cache-Control': 'no-store' } })
  }
}
