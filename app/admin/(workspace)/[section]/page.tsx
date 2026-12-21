import { notFound } from 'next/navigation'
import { AdminSectionPage, isAdminSection } from '@/components/admin/admin-pages'
import { requireAdminSession } from '@/lib/admin/auth'
import { canAccessAdminSection } from '@/lib/admin/permissions'

export default async function AdminModuleRoute({ params }: { params: Promise<{ section: string }> }) {
  const { section } = await params
  if (!isAdminSection(section)) notFound()
  const session = await requireAdminSession()
  if (!canAccessAdminSection(session.role, section)) notFound()
  return <AdminSectionPage section={section} />
}
