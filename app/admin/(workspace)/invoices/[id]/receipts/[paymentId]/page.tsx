import { notFound } from 'next/navigation'
import { requireAdminSession } from '@/lib/admin/auth'
import { canAccessAdminSection } from '@/lib/admin/permissions'
import { AdminReceiptDetail } from '@/components/admin/admin-receipt-detail'

export default async function AdminReceiptPage({ params }: { params: Promise<{ id: string; paymentId: string }> }) {
  const session = await requireAdminSession()
  if (!canAccessAdminSection(session.role, 'invoices')) notFound()
  const { id, paymentId } = await params
  return <AdminReceiptDetail invoiceId={id} paymentId={paymentId} />
}
