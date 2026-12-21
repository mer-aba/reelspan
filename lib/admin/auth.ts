import 'server-only'
import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { getFirebaseAdminAuth } from '@/lib/firebase/admin'
import type { AdminRole } from './roles'

export const ADMIN_EMAIL_DOMAIN = '@reelspandigital.ltd'
export const ADMIN_SESSION_COOKIE = 'rsd_admin_session'
export const ADMIN_SESSION_MAX_AGE = 60 * 60 * 24 * 5
export type AdminSession = { uid: string; email: string; name: string; role: AdminRole }
const roles: AdminRole[] = ['owner', 'administrator', 'sales', 'enquiries', 'project_manager', 'content_editor', 'finance']

export function isCompanyAdminEmail(email?: string | null) {
  return typeof email === 'string' && email.trim().toLowerCase().endsWith(ADMIN_EMAIL_DOMAIN)
}

export async function verifyAdminSession(value?: string): Promise<AdminSession | null> {
  if (!value) return null
  try {
    const decoded = await getFirebaseAdminAuth().verifySessionCookie(value, true)
    if (!isCompanyAdminEmail(decoded.email) || decoded.active !== true || typeof decoded.role !== 'string' || !roles.includes(decoded.role as AdminRole)) return null
    return { uid: decoded.uid, email: decoded.email ?? '', name: decoded.name ?? decoded.email ?? 'Team member', role: decoded.role as AdminRole }
  } catch { return null }
}

export async function getCurrentAdminSession() {
  const store = await cookies()
  return verifyAdminSession(store.get(ADMIN_SESSION_COOKIE)?.value)
}

export async function requireAdminSession(): Promise<AdminSession> {
  const session = await getCurrentAdminSession()
  if (!session) redirect('/admin/sign-in')
  return session
}
