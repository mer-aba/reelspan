import { AdminClientDetail } from '@/components/admin/admin-client-detail'

export default async function ClientDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  return <AdminClientDetail id={id} />
}
