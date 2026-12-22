import 'server-only'
import { cert, getApp, getApps, initializeApp } from 'firebase-admin/app'
import { getAuth } from 'firebase-admin/auth'
import { getFirestore } from 'firebase-admin/firestore'

function getAdminApp() {
  if (getApps().length) return getApp()
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT_JSON
  if (!raw) throw new Error('FIREBASE_SERVICE_ACCOUNT_JSON is not configured on the server.')
  let account: { project_id?: string; client_email?: string; private_key?: string }
  try { account = JSON.parse(raw) } catch { throw new Error('FIREBASE_SERVICE_ACCOUNT_JSON must be valid JSON.') }
  if (!account.project_id || !account.client_email || !account.private_key) throw new Error('Firebase service-account JSON is incomplete.')
  if (process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID && account.project_id !== process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID) throw new Error('Firebase Admin credentials do not match the configured Firebase web project.')
  return initializeApp({ credential: cert({ projectId: account.project_id, clientEmail: account.client_email, privateKey: account.private_key.replace(/\\n/g, '\n') }) })
}

export function getFirebaseAdminAuth() {
  return getAuth(getAdminApp())
}

export function getFirebaseAdminDb() {
  return getFirestore(getAdminApp())
}
