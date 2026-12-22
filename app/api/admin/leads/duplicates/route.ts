import { NextRequest, NextResponse } from 'next/server'
import { FieldValue, Timestamp } from 'firebase-admin/firestore'
import { getFirebaseAdminDb } from '@/lib/firebase/admin'
import { getCurrentAdminSession } from '@/lib/admin/auth'
import { canAccessAdminSection } from '@/lib/admin/permissions'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
const fail = (message: string, status: number) => NextResponse.json({ error: message }, { status, headers: { 'Cache-Control': 'no-store' } })
const clean = (value: unknown) => typeof value === 'string' ? value.trim().toLowerCase().replace(/\s+/g, ' ') : ''
const email = (value: unknown) => clean(value)
const phone = (value: unknown) => { if (typeof value !== 'string') return ''; let digits = value.replace(/\D/g, ''); if (digits.startsWith('256') && digits.length >= 12) digits = digits.slice(3); else if (digits.startsWith('211') && digits.length >= 12) digits = digits.slice(3); return digits.replace(/^0+/, '').slice(-10) }
const name = (value: unknown) => clean(value).replace(/[^a-z0-9 ]/g, '').replace(/\b(ltd|limited|company|co)\b/g, '').trim()
const iso = (value: unknown) => value instanceof Timestamp ? value.toDate().toISOString() : null

export async function GET() {
  const session = await getCurrentAdminSession()
  if (!session) return fail('Authentication required.', 401)
  if (!canAccessAdminSection(session.role, 'leads')) return fail('You do not have access to leads.', 403)
  try {
    const db = getFirebaseAdminDb()
    const snapshot = await db.collection('leads').orderBy('createdAt', 'desc').limit(500).get()
    const leads = snapshot.docs.filter(doc => !doc.get('mergedInto')).map(doc => ({ id: doc.id, reference: doc.get('reference') ?? doc.id, name: doc.get('name') ?? '', organisation: doc.get('organisation') ?? '', primaryEmail: doc.get('primaryEmail') ?? '', telephone: doc.get('telephone') ?? '', stage: doc.get('stage') ?? 'new', ownerUid: doc.get('ownerUid') ?? null, clientId: doc.get('clientId') ?? null, createdAt: iso(doc.get('createdAt')) }))
    const pairs: Array<{ first: typeof leads[number]; second: typeof leads[number]; score: number; reasons: string[] }> = []
    for (let i = 0; i < leads.length; i++) for (let j = i + 1; j < leads.length; j++) {
      const a = leads[i], b = leads[j], reasons: string[] = []
      if (email(a.primaryEmail) && email(a.primaryEmail) === email(b.primaryEmail)) reasons.push('Same email address')
      if (phone(a.telephone).length >= 7 && phone(a.telephone) === phone(b.telephone)) reasons.push('Same telephone number')
      const sameName = name(a.name) && name(a.name) === name(b.name)
      const sameOrg = name(a.organisation) && name(a.organisation) === name(b.organisation)
      if (sameName && sameOrg) reasons.push('Same contact and organisation')
      else if (sameName) reasons.push('Same contact name')
      else if (sameOrg) reasons.push('Same organisation')
      let score = reasons.includes('Same email address') ? 100 : reasons.includes('Same telephone number') ? 95 : sameName && sameOrg ? 85 : sameName ? 60 : sameOrg ? 40 : 0
      if (score >= 60) pairs.push({ first: a, second: b, score, reasons })
    }
    pairs.sort((a, b) => b.score - a.score)
    return NextResponse.json({ pairs: pairs.slice(0, 100), scanned: leads.length }, { headers: { 'Cache-Control': 'no-store' } })
  } catch { return fail('Possible duplicates could not be checked.', 500) }
}

export async function POST(request: NextRequest) {
  const session = await getCurrentAdminSession()
  if (!session) return fail('Authentication required.', 401)
  if (!canAccessAdminSection(session.role, 'team')) return fail('Only administrators can merge lead records.', 403)
  if (request.headers.get('origin') !== request.nextUrl.origin) return fail('Invalid request origin.', 403)
  let body: { primaryId?: unknown; sourceIds?: unknown }
  try { body = await request.json() as typeof body } catch { return fail('A valid request body is required.', 400) }
  const primaryId = typeof body.primaryId === 'string' ? body.primaryId : ''
  const sourceIds = Array.isArray(body.sourceIds) ? body.sourceIds : []
  if (!primaryId || primaryId.length > 128 || primaryId.includes('/') || sourceIds.length < 1 || sourceIds.length > 4 || sourceIds.some(id => typeof id !== 'string' || !id || id.length > 128 || id.includes('/') || id === primaryId) || new Set(sourceIds).size !== sourceIds.length) return fail('Choose one primary lead and between one and four different duplicate records.', 400)
  const ids = sourceIds as string[]
  const mergeJobId = [primaryId, ...ids.slice().sort()].join(':')
  try {
    const db = getFirebaseAdminDb(), primaryRef = db.collection('leads').doc(primaryId), sourceRefs = ids.map(id => db.collection('leads').doc(id))
    const allRefs = [primaryRef, ...sourceRefs]
    const snapshots = await db.getAll(...allRefs)
    const primarySnap = snapshots[0]
    if (!primarySnap.exists) return fail('The primary lead could not be found.', 404)
    if (primarySnap.get('mergedInto')) return fail('The selected primary lead has already been merged. Refresh and choose the surviving record.', 409)
    if (primarySnap.get('clientId')) return fail('Converted leads cannot be merged in this operation. Review the linked client first.', 409)
    const sources = snapshots.slice(1)
    if (sources.some(s => !s.exists)) return fail('One or more duplicate leads could not be found. Refresh the duplicate review.', 404)
    if (sources.some(s => s.get('clientId'))) return fail('A converted lead cannot be merged. Review its linked client first.', 409)
    if (sources.some(s => s.get('mergedInto') && s.get('mergedInto') !== primaryId)) return fail('A duplicate has already been merged into another lead. Refresh and review the current records.', 409)
    if (sources.some(s => s.get('mergedInto') === primaryId && s.get('mergeStatus') === 'complete')) return fail('This duplicate has already been merged into the selected lead.', 409)

    await db.runTransaction(async tx => {
      const current = await tx.get(primaryRef)
      if (!current.exists || current.get('mergedInto') || current.get('clientId')) throw new Error('PRIMARY_CHANGED')
      if (current.get('mergeStatus') === 'merging' && current.get('mergeJobId') !== mergeJobId) throw new Error('MERGE_IN_PROGRESS')
      for (const ref of sourceRefs) {
        const source = await tx.get(ref)
        if (!source.exists || source.get('clientId') || (source.get('mergedInto') && source.get('mergedInto') !== primaryId) || (source.get('mergeStatus') === 'merging' && source.get('mergeJobId') !== mergeJobId)) throw new Error('SOURCE_CHANGED')
      }
      tx.update(primaryRef, { mergeStatus: 'merging', mergeJobId, updatedAt: FieldValue.serverTimestamp(), updatedBy: session.uid })
      for (const ref of sourceRefs) tx.update(ref, { mergeStatus: 'merging', mergeJobId, updatedAt: FieldValue.serverTimestamp(), updatedBy: session.uid })
    })

    let copiedNotes = 0, copiedInteractions = 0, relinkedEnquiries = 0, relinkedActivities = 0
    const primaryData = primarySnap.data() ?? {}
    const batchWrites: Array<(batch: FirebaseFirestore.WriteBatch) => void> = []
    for (const source of sources) {
      for (const sub of ['notes', 'interactions']) {
        const entries = await source.ref.collection(sub).get()
        for (const entry of entries.docs) {
          const target = primaryRef.collection(sub).doc('merged_' + source.id + '_' + entry.id)
          batchWrites.push(batch => batch.set(target, { ...entry.data(), mergedFromLeadId: source.id, mergedFromEntryId: entry.id, mergedAt: FieldValue.serverTimestamp() }, { merge: true }))
          if (sub === 'notes') copiedNotes++; else copiedInteractions++
        }
      }
      const enquiries = await db.collection('enquiries').where('leadId', '==', source.id).get()
      for (const enquiry of enquiries.docs) {
        batchWrites.push(batch => batch.update(enquiry.ref, { leadId: primaryId, leadReference: primaryData.reference ?? primaryId, mergedFromLeadId: source.id, updatedAt: FieldValue.serverTimestamp() }))
        relinkedEnquiries++
      }
      const activities = await db.collection('adminActivity').where('leadId', '==', source.id).get()
      for (const activity of activities.docs) {
        batchWrites.push(batch => batch.update(activity.ref, { leadId: primaryId, leadReference: primaryData.reference ?? primaryId, mergedFromLeadId: source.id }))
        relinkedActivities++
      }
    }
    for (let i = 0; i < batchWrites.length; i += 400) {
      const batch = db.batch()
      for (const write of batchWrites.slice(i, i + 400)) write(batch)
      await batch.commit()
    }
    const mergedFields: Record<string, unknown> = {}
    for (const field of ['name', 'organisation', 'primaryEmail', 'telephone', 'country', 'service', 'message', 'budget', 'timeline']) {
      if (!(typeof primaryData[field] === 'string' && primaryData[field].trim())) {
        const fallback = sources.map(source => source.get(field)).find(value => typeof value === 'string' && value.trim())
        if (typeof fallback === 'string') mergedFields[field] = fallback
      }
    }
    const sourceEnquiryIds = new Set<string>(Array.isArray(primaryData.sourceEnquiryIds) ? primaryData.sourceEnquiryIds.filter((id: unknown): id is string => typeof id === 'string') : [])
    for (const source of sources) if (Array.isArray(source.get('sourceEnquiryIds'))) for (const id of source.get('sourceEnquiryIds') as unknown[]) if (typeof id === 'string') sourceEnquiryIds.add(id)
    const activityRef = db.collection('adminActivity').doc()
    const finalBatch = db.batch()
    finalBatch.update(primaryRef, { ...mergedFields, sourceEnquiryIds: [...sourceEnquiryIds], mergedLeadIds: FieldValue.arrayUnion(...ids), mergeStatus: 'complete', updatedAt: FieldValue.serverTimestamp(), updatedBy: session.uid })
    for (const ref of sourceRefs) finalBatch.update(ref, { mergeStatus: 'complete', mergedInto: primaryId, mergedIntoReference: primaryData.reference ?? primaryId, mergedAt: FieldValue.serverTimestamp(), mergedBy: session.uid })
    finalBatch.create(activityRef, { type: 'lead.records_merged', leadId: primaryId, leadReference: primaryData.reference ?? primaryId, mergedLeadIds: ids, summary: 'Duplicate lead records merged', actorUid: session.uid, actorEmail: session.email, actorName: session.name, createdAt: FieldValue.serverTimestamp() })
    await finalBatch.commit()
    return NextResponse.json({ success: true, primaryId, merged: ids.length, copiedNotes, copiedInteractions, relinkedEnquiries, relinkedActivities }, { headers: { 'Cache-Control': 'no-store' } })
  } catch (error) {
    const message = error instanceof Error ? error.message : ''
    if (message === 'PRIMARY_CHANGED' || message === 'SOURCE_CHANGED') return fail('The lead records changed during review. Refresh and try again.', 409)
    if (message === 'MERGE_IN_PROGRESS') return fail('Another merge is already in progress for this lead. Refresh before trying again.', 409)
    return fail('The merge could not be completed. The records have been retained for safe recovery; refresh before retrying.', 500)
  }
}
