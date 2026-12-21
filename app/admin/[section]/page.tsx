import { notFound } from 'next/navigation'
import { AdminSectionPage, isAdminSection } from '@/components/admin/admin-pages'

export default async function AdminModuleRoute({ params }: { params: Promise<{ section: string }> }) {
  const { section } = await params
  if (!isAdminSection(section)) notFound()
  return <AdminSectionPage section={section} />
}
