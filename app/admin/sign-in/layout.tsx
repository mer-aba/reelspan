import type { ReactNode } from 'react'
import { redirect } from 'next/navigation'
import { getCurrentAdminSession } from '@/lib/admin/auth'
import { AdminShell } from '@/components/admin/admin-shell'

export default async function AdminSignInLayout({ children }: { children: ReactNode }) {
  const session = await getCurrentAdminSession()
  if (session) redirect('/admin')
  return <AdminShell>{children}</AdminShell>
}
