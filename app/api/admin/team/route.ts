import { NextResponse } from 'next/server'
import { getFirebaseAdminDb } from '@/lib/firebase/admin'
import { getCurrentAdminSession } from '@/lib/admin/auth'
import { canAccessAdminSection } from '@/lib/admin/permissions'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const fail = (message: string, status: number) =>
  NextResponse.json({ error: message }, { status, headers: { 'Cache-Control': 'no-store' } })

const roles = ['owner', 'administrator', 'sales', 'enquiries', 'project_manager', 'content_editor', 'finance']

export async function GET() {
  const session = await getCurrentAdminSession()
  if (!session) return fail('Authentication required.', 401)
  if (!canAccessAdminSection(session.role, 'team')) return fail('Only administrators can view the team directory.', 403)

  try {
    const snapshot = await getFirebaseAdminDb().collection('adminUsers').where('active', '==', true).get()
    const members = snapshot.docs
      .map((doc) => {
        const data = doc.data()
        return {
          uid: doc.id,
          displayName: typeof data.displayName === 'string' ? data.displayName : '',
          email: typeof data.email === 'string' ? data.email.toLowerCase() : '',
          role: typeof data.role === 'string' && roles.includes(data.role) ? data.role : '',
        }
      })
      .filter((member) => member.email.endsWith('@reelspandigital.ltd') && member.role)
      .sort((a, b) => a.displayName.localeCompare(b.displayName))

    return NextResponse.json({ members }, { headers: { 'Cache-Control': 'no-store' } })
  } catch {
    return fail('The active team directory could not be loaded.', 500)
  }
}
