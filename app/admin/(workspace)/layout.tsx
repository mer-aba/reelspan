import type { ReactNode } from 'react'
import { requireAdminSession } from '@/lib/admin/auth'
import { AdminShell } from '@/components/admin/admin-shell'

export default async function AdminWorkspaceLayout({ children }: { children: ReactNode }) {
  const session = await requireAdminSession()
  return <AdminShell session={session}>{children}</AdminShell>
}
