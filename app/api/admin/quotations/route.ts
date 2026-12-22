import { NextRequest, NextResponse } from 'next/server'
import { FieldValue, Timestamp } from 'firebase-admin/firestore'
import { getFirebaseAdminDb } from '@/lib/firebase/admin'
import { getCurrentAdminSession } from '@/lib/admin/auth'
import { canAccessAdminSection } from '@/lib/admin/permissions'

export const runtime='nodejs'
export const dynamic='force-dynamic'
const fail=(message:string,status:number)=>NextResponse.json({error:message},{status,headers:{'Cache-Control':'no-store'}})
const states=['draft','sent','accepted','declined','expired','cancelled'] as const
const round=(n:number)=>Math.round((n+Number.EPSILON)*100)/100
const dateOk=(v:unknown)=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&!Number.isNaN(new Date(v).getTime())
const serialise=(id:string,d:FirebaseFirestore.DocumentData)=>({id,reference:d.reference,clientId:d.clientId,clientReference:d.clientReference,organisation:d.organisation,attentionContactId:d.attentionContactId??null,attentionToName:d.attentionToName??'',recipientEmail:d.recipientEmail??'',title:d.title??'',description:d.description??'',lineItems:d.lineItems??[],subtotal:d.subtotal??0,taxAmount:d.taxAmount??0,total:d.total??0,currency:d.currency??'UGX',issueDate:d.issueDate??'',validUntil:d.validUntil??'',status:d.status??'draft',notes:d.notes??'',projectId:d.projectId??null,createdAt:d.createdAt instanceof Timestamp?d.createdAt.toDate().toISOString():null})
export async function GET(){
 const session=await getCurrentAdminSession();if(!session)return fail('Authentication required.',401)
 if(!canAccessAdminSection(session.role,'quotations'))return fail('You do not have access to quotations.',403)
 try{const snap=await getFirebaseAdminDb().collection('quotations').orderBy('createdAt','desc').limit(250).get();return NextResponse.json({quotations:snap.docs.map(d=>serialise(d.id,d.data()))},{headers:{'Cache-Control':'no-store'}})}catch{return fail('Quotations could not be loaded.',500)}
}
export async function POST(request:NextRequest){
 const session=await getCurrentAdminSession();if(!session)return fail('Authentication required.',401)
 if(!canAccessAdminSection(session.role,'quotations'))return fail('You do not have access to quotations.',403)
 if(request.headers.get('origin')!==request.nextUrl.origin)return fail('Invalid request origin.',403)
 let body:Record<string,unknown>;try{body=await request.json() as Record<string,unknown>}catch{return fail('A valid request body is required.',400)}
 const clientId=typeof body.clientId==='string'?body.clientId:'',title=typeof body.title==='string'?body.title.trim():''
 if(!clientId||clientId.includes('/')||clientId.length>128)return fail('Select a client organisation.',400)
 if(title.length<3||title.length>180)return fail('Enter a quotation title.',400)
 if(!dateOk(body.issueDate)||!dateOk(body.validUntil)||String(body.validUntil)<String(body.issueDate))return fail('Enter valid issue and validity dates.',400)
 if(!Array.isArray(body.lineItems)||body.lineItems.length<1||body.lineItems.length>30)return fail('Add between 1 and 30 quotation items.',400)
 const lineItems: { description: string; quantity: number; unitPrice: number; lineTotal: number }[] = []
 for(const raw of body.lineItems){if(!raw||typeof raw!=='object')return fail('A quotation item is invalid.',400);const item=raw as Record<string,unknown>,description=typeof item.description==='string'?item.description.trim():'',quantity=Number(item.quantity),unitPrice=Number(item.unitPrice);if(!description||description.length>240||!Number.isFinite(quantity)||quantity<=0||!Number.isFinite(unitPrice)||unitPrice<0)return fail('Check quotation descriptions, quantities and prices.',400);lineItems.push({description,quantity,unitPrice,lineTotal:round(quantity*unitPrice)})}
 const subtotal=round(lineItems.reduce((sum,item)=>sum+item.lineTotal,0)),taxAmount=body.taxAmount==null||body.taxAmount===''?0:Number(body.taxAmount)
 if(!Number.isFinite(taxAmount)||taxAmount<0||taxAmount>subtotal)return fail('Enter a valid tax amount.',400)
 try{
  const db=getFirebaseAdminDb(),clientRef=db.collection('clients').doc(clientId),client=await clientRef.get()
  if(!client.exists)return fail('Client organisation not found.',404)
  const contactsSnap=await clientRef.collection('contacts').where('isActive','==',true).get(),contacts=contactsSnap.docs.map(d=>({id:d.id,...d.data()})) as (FirebaseFirestore.DocumentData&{id:string})[]
  const chosenId=typeof body.attentionContactId==='string'?body.attentionContactId:''
  const ranks:Record<string,number>={accounts:0,director:1,management:2,procurement:3,project:4,general:5}
  const chosen=chosenId?contacts.find(c=>c.id===chosenId):[...contacts].sort((a,b)=>Number(b.isBillingContact===true)-Number(a.isBillingContact===true)||Number(a.invoicePriority??5)-Number(b.invoicePriority??5)||(ranks[String(a.contactRole??'general')]??5)-(ranks[String(b.contactRole??'general')]??5)||Number(b.isPrimaryContact===true)-Number(a.isPrimaryContact===true))[0]
  if(chosenId&&!chosen)return fail('Selected representative is not active under this organisation.',400)
  const email=(chosen?.emails?.find((x:{isPrimary?:boolean})=>x.isPrimary)?.value??chosen?.emails?.[0]?.value)||client.get('billingEmail')||client.get('email')||''
  if(!email)return fail('Add an email to the selected representative or organisation billing profile.',400)
  const ref=db.collection('quotations').doc(),period=String(body.issueDate).slice(5,7)+String(body.issueDate).slice(2,4),counterRef=db.collection('documentCounters').doc('quotation-'+period),activityRef=db.collection('adminActivity').doc()
  await db.runTransaction(async tx=>{const counter=await tx.get(counterRef),next=Number(counter.get('value')??0)+1,reference=`RSD-QUO-${period}-${String(next).padStart(3,'0')}`;tx.set(counterRef,{value:next,updatedAt:FieldValue.serverTimestamp()},{merge:true});tx.create(ref,{reference,clientId,clientReference:client.get('reference')??clientId,organisation:client.get('organisation')||client.get('name')||'',attentionContactId:chosen?.id??null,attentionToName:chosen?.name??'',recipientEmail:email,title,description:typeof body.description==='string'?body.description.trim().slice(0,5000):'',lineItems,subtotal,taxAmount:round(taxAmount),total:round(subtotal+taxAmount),currency:body.currency==='USD'?'USD':'UGX',issueDate:body.issueDate,validUntil:body.validUntil,status:'draft',notes:typeof body.notes==='string'?body.notes.trim().slice(0,3000):'',createdAt:FieldValue.serverTimestamp(),updatedAt:FieldValue.serverTimestamp(),createdBy:session.uid});tx.create(activityRef,{type:'quotation.created',quotationId:ref.id,quotationReference:reference,clientId,clientReference:client.get('reference')??clientId,actorUid:session.uid,actorEmail:session.email,actorName:session.name,createdAt:FieldValue.serverTimestamp()})})
  const saved=await ref.get();return NextResponse.json({quotation:serialise(saved.id,saved.data()??{})},{status:201,headers:{'Cache-Control':'no-store'}})
 }catch{return fail('Quotation could not be created.',500)}
}
export async function PATCH(request:NextRequest){
 const session=await getCurrentAdminSession();if(!session)return fail('Authentication required.',401)
 if(!canAccessAdminSection(session.role,'quotations'))return fail('You do not have access to quotations.',403)
 if(request.headers.get('origin')!==request.nextUrl.origin)return fail('Invalid request origin.',403)
 let body:Record<string,unknown>;try{body=await request.json() as Record<string,unknown>}catch{return fail('A valid request body is required.',400)}
 if(typeof body.id!=='string'||body.id.length>128||body.id.includes('/')||typeof body.status!=='string'||!states.includes(body.status as typeof states[number]))return fail('Choose a valid quotation and status.',400)
 try{const db=getFirebaseAdminDb(),ref=db.collection('quotations').doc(body.id),activityRef=db.collection('adminActivity').doc();await db.runTransaction(async tx=>{const current=await tx.get(ref);if(!current.exists)throw new Error('NOT_FOUND');const previous=current.get('status')??'draft';tx.update(ref,{status:body.status,updatedAt:FieldValue.serverTimestamp(),updatedBy:session.uid});tx.create(activityRef,{type:'quotation.status_changed',quotationId:body.id,quotationReference:current.get('reference')??body.id,previousStatus:previous,newStatus:body.status,actorUid:session.uid,actorEmail:session.email,actorName:session.name,createdAt:FieldValue.serverTimestamp()})});const saved=await ref.get();return NextResponse.json({quotation:serialise(saved.id,saved.data()??{})},{headers:{'Cache-Control':'no-store'}})}catch(e){if(e instanceof Error&&e.message==='NOT_FOUND')return fail('Quotation not found.',404);return fail('Quotation status could not be updated.',500)}
}
