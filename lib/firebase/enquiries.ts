import {
  collection,
  doc,
  serverTimestamp,
  setDoc,
} from 'firebase/firestore'
import { getFirebaseDb } from './client'

export type ContactEnquiryInput = {
  type: 'contact'
  name: string
  email: string
  organisation: string
  topic: string
  subject: string
  message: string
  privacyAccepted: true
}

export type ProjectEnquiryInput = {
  type: 'project'
  name: string
  organisation: string
  email: string
  telephone: string
  country: string
  service: string
  description: string
  website: string
  objective: string
  budget: string
  timeline: string
  privacyAccepted: true
}

export type EnquiryInput = ContactEnquiryInput | ProjectEnquiryInput

/**
 * The public form creates only the private enquiry record. It then asks the
 * same-origin server to create/link a lead from that persisted record. Lead
 * creation is idempotent; a transient automation failure never loses the
 * enquiry or falsely reports that the form submission itself failed.
 */
export async function submitEnquiry(input: EnquiryInput): Promise<string> {
  const db = getFirebaseDb()
  const enquiryRef = doc(collection(db, 'enquiries'))

  await setDoc(enquiryRef, {
    ...input,
    reference: enquiryRef.id,
    source: 'website',
    status: 'new',
    createdAt: serverTimestamp(),
  })

  try {
    const response = await fetch('/api/public/enquiries/lead', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ enquiryId: enquiryRef.id }),
    })
    if (!response.ok) console.error('Enquiry was saved, but automatic lead creation needs retrying.')
  } catch {
    console.error('Enquiry was saved, but automatic lead creation could not be reached.')
  }

  return `RSD-ENQ-${enquiryRef.id.slice(0, 8).toUpperCase()}`
}
