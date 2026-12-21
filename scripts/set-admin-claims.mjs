import { cert, getApps, initializeApp } from 'firebase-admin/app'
import { getAuth } from 'firebase-admin/auth'
import { FieldValue, getFirestore } from 'firebase-admin/firestore'

const raw = process.env.FIREBASE_SERVICE_ACCOUNT_JSON
const uid = process.env.ADMIN_USER_UID
const role = process.env.ADMIN_USER_ROLE
const active = process.env.ADMIN_USER_ACTIVE !== 'false'

const roleEmails = {
  owner: 'mer@reelspandigital.ltd',
  administrator: 'management@reelspandigital.ltd',
  sales: 'sales@reelspandigital.ltd',
  enquiries: 'info@reelspandigital.ltd',
}

if (!raw || !uid || !role || !Object.hasOwn(roleEmails, role)) {
  throw new Error('Set FIREBASE_SERVICE_ACCOUNT_JSON, ADMIN_USER_UID and ADMIN_USER_ROLE (owner, administrator, sales or enquiries).')
}

const serviceAccount = JSON.parse(raw)
if (process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID && serviceAccount.project_id !== process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID) {
  throw new Error('Service-account project does not match NEXT_PUBLIC_FIREBASE_PROJECT_ID.')
}

const app = getApps()[0] ?? initializeApp({ credential: cert(serviceAccount) })
const auth = getAuth(app)
const db = getFirestore(app)
const user = await auth.getUser(uid)
const email = user.email?.trim().toLowerCase()

if (email !== roleEmails[role]) {
  throw new Error(`Role ${role} can only be assigned to ${roleEmails[role]}. Supplied UID belongs to ${email ?? 'an account without an email'}.`)
}

if (!user.emailVerified && active) {
  throw new Error('Verify this Firebase Auth user email before granting admin access.')
}

const claims = { ...(user.customClaims ?? {}), role, active }
await auth.setCustomUserClaims(uid, claims)
await db.collection('adminUsers').doc(uid).set({
  uid,
  email,
  displayName: user.displayName || email.split('@')[0],
  role,
  active,
  emailVerified: user.emailVerified,
  updatedAt: FieldValue.serverTimestamp(),
  ...(user.metadata.creationTime ? { authCreatedAt: user.metadata.creationTime } : {}),
}, { merge: true })

await auth.revokeRefreshTokens(uid)
console.log(`${active ? 'Granted' : 'Revoked'} ${role} access for ${email}. Firestore adminUsers/${uid} profile updated. The user must sign in again.`)
