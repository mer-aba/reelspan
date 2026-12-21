import { cert, getApps, initializeApp } from 'firebase-admin/app'
import { getAuth } from 'firebase-admin/auth'

const raw = process.env.FIREBASE_SERVICE_ACCOUNT_JSON
const uid = process.env.ADMIN_USER_UID
const role = process.env.ADMIN_USER_ROLE || 'owner'
const active = process.env.ADMIN_USER_ACTIVE !== 'false'
const roles = ['owner', 'administrator', 'sales', 'project_manager', 'content_editor', 'finance']

if (!raw || !uid || !roles.includes(role)) {
  throw new Error('Set FIREBASE_SERVICE_ACCOUNT_JSON, ADMIN_USER_UID and a valid ADMIN_USER_ROLE.')
}

const serviceAccount = JSON.parse(raw)
if (process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID && serviceAccount.project_id !== process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID) throw new Error('Service-account project does not match NEXT_PUBLIC_FIREBASE_PROJECT_ID.')
const app = getApps()[0] ?? initializeApp({ credential: cert(serviceAccount) })
const auth = getAuth(app)
const user = await auth.getUser(uid)

if (!user.emailVerified && active) {
  throw new Error('Verify this Firebase Auth user email before granting admin access.')
}

await auth.setCustomUserClaims(uid, { ...(user.customClaims ?? {}), role, active })
await auth.revokeRefreshTokens(uid)
console.log(`${active ? 'Granted' : 'Revoked'} ${role} access for ${user.email}. They must sign in again.`)
