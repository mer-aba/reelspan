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
 * Public website submissions can create an enquiry only. Firestore rules deny
 * public reads, updates and deletes. Admin access will be implemented separately.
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

  return `RSD-ENQ-${enquiryRef.id.slice(0, 8).toUpperCase()}`
}
