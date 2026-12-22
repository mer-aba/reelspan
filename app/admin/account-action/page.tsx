import { AdminAccountActionForm } from '@/components/admin/admin-account-action-form'

type Props = {
  searchParams: Promise<{
    mode?: string
    oobCode?: string
    continueUrl?: string
  }>
}

export default async function AdminAccountActionPage({ searchParams }: Props) {
  const params = await searchParams
  return (
    <AdminAccountActionForm
      mode={params.mode}
      oobCode={params.oobCode}
      continueUrl={params.continueUrl}
    />
  )
}
