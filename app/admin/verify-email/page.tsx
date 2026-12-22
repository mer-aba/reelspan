import { AdminVerifyEmailForm } from '@/components/admin/admin-verify-email-form'

type Props = {
  searchParams: Promise<{ mode?: string; oobCode?: string }>
}

export default async function AdminVerifyEmailPage({ searchParams }: Props) {
  const params = await searchParams
  return <AdminVerifyEmailForm mode={params.mode} oobCode={params.oobCode} />
}
