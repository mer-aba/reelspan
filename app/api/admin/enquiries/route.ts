import { NextRequest, NextResponse } from 'next/server'
import { FieldValue, Timestamp, type DocumentData } from 'firebase-admin/firestore'
import { getFirebaseAdminDb } from '@/lib/firebase/admin'
import { getCurrentAdminSession } from '@/lib/admin/auth'
import { canAccessAdminSection } from '@/lib/admin/permissions'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const statuses = ['new', 'under_review', 'awaiting_information', 'preparing_quotation', 'quotation_sent', 'converted', 'closed'] as const
type EnquiryStatus = typeof statuses[number]

function responseError(message: string, status: number) {
  return NextResponse.json({ error: message }, { status, headers: { 'Cache-Control': 'no-store' } })
}

function serializeTimestamp(value: unknown) {
  if (value instanceof Timestamp) return value.toDate().toISOString()
  if (value && typeof value === 'object' && 'toDate' in value && typeof value.toDate === 'function') {
    return (value.toDate() as Date).toISOString()
  }
  return null
}

function serializeEnquiry(id: string, data: DocumentData) {
  return {
    id,
    reference: typeof data.reference === 'string' && data.reference.startsWith('RSD-ENQ-') ? data.reference : `RSD-ENQ-${id.slice(0, 8).toUpperCase()}`,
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
    status: statuses.includes(data.status) ? data.status : 'new',
    createdAt: serializeTimestamp(data.createdAt),
    updatedAt: serializeTimestamp(data.updatedAt),
  }
}

export async function GET(request: NextRequest) {
  const session = await getCurrentAdminSession()
  if (!session) return responseError('Authentication required.', 401)
  if (!canAccessAdminSection(session.role, 'enquiries')) return responseError('You do not have access to enquiries.', 403)

  try {
    const snapshot = await getFirebaseAdminDb()
      .collection('enquiries')
      .orderBy('createdAt', 'desc')
      .limit(100)
      .get()
    const enquiries = snapshot.docs.map((document) => serializeEnquiry(document.id, document.data()))
    return NextResponse.json({ enquiries }, { headers: { 'Cache-Control': 'no-store' } })
  } catch {
    return responseError('Enquiries could not be loaded. Check the server Firebase configuration.', 500)
  }
}

export async function PATCH(request: NextRequest) {
  const session = await getCurrentAdminSession()
  if (!session) return responseError('Authentication required.', 401)
  if (!canAccessAdminSection(session.role, 'enquiries')) return responseError('You do not have access to enquiries.', 403)
  const origin = request.headers.get('origin')
  if (!origin || origin !== request.nextUrl.origin) return responseError('Invalid request origin.', 403)

  let body: { id?: unknown; status?: unknown }
  try {
    body = await request.json() as { id?: unknown; status?: unknown }
  } catch {
    return responseError('A valid request body is required.', 400)
  }

  if (typeof body.id !== 'string' || body.id.length < 8 || body.id.length > 128) return responseError('Invalid enquiry reference.', 400)
  if (typeof body.status !== 'string' || !statuses.includes(body.status as EnquiryStatus)) return responseError('Choose a valid enquiry status.', 400)

  try {
    const db = getFirebaseAdminDb()
    const enquiryRef = db.collection('enquiries').doc(body.id)
    const activityRef = db.collection('adminActivity').doc()
    await db.runTransaction(async (transaction) => {
      const enquiry = await transaction.get(enquiryRef)
      if (!enquiry.exists) throw new Error('ENQUIRY_NOT_FOUND')
      const previousStatus = enquiry.get('status') ?? 'new'
      transaction.update(enquiryRef, {
        status: body.status,
        updatedAt: FieldValue.serverTimestamp(),
        updatedBy: session.uid,
      })
      transaction.create(activityRef, {
        type: 'enquiry.status_changed',
        recordId: body.id,
        recordReference: enquiry.get('reference') ?? body.id,
        actorUid: session.uid,
        actorEmail: session.email,
        actorName: session.name,
        previousStatus,
        newStatus: body.status,
        createdAt: FieldValue.serverTimestamp(),
      })
    })
    return NextResponse.json({ ok: true, status: body.status }, { headers: { 'Cache-Control': 'no-store' } })
  } catch (error) {
    if (error instanceof Error && error.message === 'ENQUIRY_NOT_FOUND') return responseError('This enquiry no longer exists.', 404)
    return responseError('The enquiry status could not be updated.', 500)
  }
}
