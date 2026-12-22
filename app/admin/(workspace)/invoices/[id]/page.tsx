import {notFound} from 'next/navigation'
import {requireAdminSession} from '@/lib/admin/auth'
import {canAccessAdminSection} from '@/lib/admin/permissions'
import {AdminInvoiceDetail} from '@/components/admin/admin-invoice-detail'
export default async function AdminInvoiceDetailPage({params}:{params:Promise<{id:string}>}){const session=await requireAdminSession();if(!canAccessAdminSection(session.role,'invoices'))notFound();const{id}=await params;return <AdminInvoiceDetail id={id}/>}
