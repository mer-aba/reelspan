import { notFound } from 'next/navigation'
import { requireAdminSession } from '@/lib/admin/auth'
import { canAccessAdminSection } from '@/lib/admin/permissions'
import { AdminProjectDetail } from '@/components/admin/admin-project-detail'

export default async function AdminProjectDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await requireAdminSession()
  if (!canAccessAdminSection(session.role, 'projects')) notFound()
  const { id } = await params
  return <AdminProjectDetail id={id} />
}
