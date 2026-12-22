import { notFound } from 'next/navigation'
import { requireAdminSession } from '@/lib/admin/auth'
import { canAccessAdminSection } from '@/lib/admin/permissions'
import { AdminLeadDetail } from '@/components/admin/admin-lead-detail'
export default async function AdminLeadDetailPage({params}:{params:Promise<{id:string}>}) {
 const session=await requireAdminSession()
 if(!canAccessAdminSection(session.role,'leads'))notFound()
 const {id}=await params
 return <AdminLeadDetail id={id}/>
}
