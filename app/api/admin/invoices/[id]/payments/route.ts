import { NextRequest, NextResponse } from 'next/server'
import { FieldValue } from 'firebase-admin/firestore'
import { getFirebaseAdminDb } from '@/lib/firebase/admin'
import { getCurrentAdminSession } from '@/lib/admin/auth'
import { canAccessAdminSection } from '@/lib/admin/permissions'

export const runtime = 'nodejs'
const fail=(message:string,status:number)=>NextResponse.json({error:message},{status,headers:{'Cache-Control':'no-store'}})
export async function POST(request:NextRequest,{params}:{params:Promise<{id:string}>}) {
  const session=await getCurrentAdminSession()
  if(!session)return fail('Authentication required.',401)
  if(!canAccessAdminSection(session.role,'invoices'))return fail('You do not have access to invoices.',403)
  if(request.headers.get('origin')!==request.nextUrl.origin)return fail('Invalid request origin.',403)
  const {id}=await params
  if(!id||id.length>128||id.includes('/'))return fail('Invalid invoice reference.',400)
  let body:Record<string,unknown>
  try{body=await request.json() as Record<string,unknown>}catch{return fail('A valid request body is required.',400)}
  const amount=Number(body.amount)
  if(!Number.isFinite(amount)||amount<=0||amount>1e12)return fail('Enter a valid payment amount.',400)
  const method=['bank_transfer','mobile_money','cash','card','other'].includes(String(body.method))?String(body.method):'other'
  if(typeof body.paidAt!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(body.paidAt))return fail('Enter the payment date.',400)
  try{
    const db=getFirebaseAdminDb(), invoiceRef=db.collection('invoices').doc(id), paymentRef=invoiceRef.collection('payments').doc(), activityRef=db.collection('adminActivity').doc()
    let receiptReference=''
    await db.runTransaction(async tx=>{
      const invoice=await tx.get(invoiceRef)
      if(!invoice.exists)throw new Error('INVOICE_NOT_FOUND')
      const data=invoice.data()??{}, balance=Number(data.balance??data.total??0)
      if(amount>balance+0.0001)throw new Error('OVERPAYMENT')
      const period=String(body.paidAt).slice(5,7)+String(body.paidAt).slice(2,4)
      const counterRef=db.collection('documentCounters').doc('receipt-'+period)
      const counter=await tx.get(counterRef), next=Number(counter.get('value')??0)+1
      receiptReference=`RSD-REC-${period}-${String(next).padStart(3,'0')}`
      const paid=Number(data.amountPaid??0)+amount, remaining=Math.max(0,Number(data.total??0)-paid)
      tx.set(counterRef,{value:next,updatedAt:FieldValue.serverTimestamp()},{merge:true})
      tx.create(paymentRef,{receiptReference,invoiceId:id,invoiceReference:data.reference??id,clientId:data.clientId??null,amount,currency:data.currency??'UGX',method,transactionReference:typeof body.transactionReference==='string'?body.transactionReference.trim().slice(0,160):'',paidAt:body.paidAt,notes:typeof body.notes==='string'?body.notes.trim().slice(0,1000):'',recordedBy:session.uid,createdAt:FieldValue.serverTimestamp()})
      tx.update(invoiceRef,{amountPaid:paid,balance:remaining,status:remaining===0?'paid':'partially_paid',updatedAt:FieldValue.serverTimestamp()})
      tx.create(activityRef,{type:'invoice.payment_recorded',invoiceId:id,invoiceReference:data.reference??id,receiptReference,amount,currency:data.currency??'UGX',actorUid:session.uid,actorEmail:session.email,actorName:session.name,createdAt:FieldValue.serverTimestamp()})
    })
    return NextResponse.json({receiptReference},{status:201})
  }catch(error){const message=error instanceof Error?error.message:'';if(message==='INVOICE_NOT_FOUND')return fail('Invoice not found.',404);if(message==='OVERPAYMENT')return fail('Payment exceeds the outstanding invoice balance.',409);return fail('Payment could not be recorded.',500)}
}
