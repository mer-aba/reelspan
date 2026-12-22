import { notFound } from 'next/navigation'
import { requireAdminSession } from '@/lib/admin/auth'
import { canAccessAdminSection } from '@/lib/admin/permissions'
import { AdminEnquiryDetail } from '@/components/admin/admin-enquiry-detail'

export default async function AdminEnquiryDetailRoute({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const session = await requireAdminSession()
  if (!canAccessAdminSection(session.role, 'enquiries')) notFound()
  return <AdminEnquiryDetail id={id} />
}
