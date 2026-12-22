import {NextRequest,NextResponse} from 'next/server'
import {FieldValue,Timestamp} from 'firebase-admin/firestore'
import {getFirebaseAdminDb} from '@/lib/firebase/admin'
import {getCurrentAdminSession} from '@/lib/admin/auth'
import {canAccessAdminSection} from '@/lib/admin/permissions'
export const runtime='nodejs'
const fail=(m:string,s:number)=>NextResponse.json({error:m},{status:s,headers:{'Cache-Control':'no-store'}})
type Method={id:string;label:string;value:string;isPrimary:boolean;whatsapp?:boolean}
function validMethods(v:unknown,kind:'email'|'phone'):v is Method[]{return Array.isArray(v)&&v.length<=10&&v.every(x=>x&&typeof x.id==='string'&&typeof x.label==='string'&&x.label.length<=40&&typeof x.value==='string'&&x.value.length<=(kind==='email'?254:40)&&typeof x.isPrimary==='boolean')}
export async function PATCH(request:NextRequest,{params}:{params:Promise<{id:string;contactId:string}>}){
 const session=await getCurrentAdminSession();if(!session)return fail('Authentication required.',401)
 if(!canAccessAdminSection(session.role,'clients'))return fail('You do not have access to clients.',403)
 if(request.headers.get('origin')!==request.nextUrl.origin)return fail('Invalid request origin.',403)
 const{id,contactId}=await params;if(!id||id.includes('/')||!contactId||contactId.includes('/'))return fail('Invalid contact reference.',400)
 let body:Record<string,unknown>;try{body=await request.json() as Record<string,unknown>}catch{return fail('A valid request body is required.',400)}
 const db=getFirebaseAdminDb(),clientRef=db.collection('clients').doc(id),contactRef=clientRef.collection('contacts').doc(contactId),activityRef=db.collection('adminActivity').doc()
 const update:Record<string,unknown>={updatedAt:FieldValue.serverTimestamp(),updatedBy:session.uid}
 if(body.isActive!==undefined){if(typeof body.isActive!=='boolean')return fail('Invalid contact status.',400);update.isActive=body.isActive}
 for(const key of ['name','jobTitle','department','notes'] as const){if(body[key]!==undefined){if(typeof body[key]!=='string')return fail('Invalid contact field.',400);const value=body[key].trim(),limit=key==='notes'?3000:120;if(value.length>limit||(key==='name'&&value.length<2))return fail('Check the contact details.',400);update[key]=value}}
 if(body.contactRole!==undefined){if(typeof body.contactRole!=='string'||!['director','management','accounts','procurement','project','general'].includes(body.contactRole))return fail('Choose a valid representative role.',400);update.contactRole=body.contactRole}
 if(body.preferredChannel!==undefined){if(!['email','phone','whatsapp'].includes(String(body.preferredChannel)))return fail('Choose a valid preferred channel.',400);update.preferredChannel=body.preferredChannel}
 if(body.isBillingContact!==undefined){if(typeof body.isBillingContact!=='boolean')return fail('Invalid billing contact flag.',400);update.isBillingContact=body.isBillingContact}
 if(body.invoicePriority!==undefined){const n=Number(body.invoicePriority);if(!Number.isInteger(n)||n<1||n>10)return fail('Invoice priority must be from 1 to 10.',400);update.invoicePriority=n}
 if(body.emails!==undefined){if(!validMethods(body.emails,'email'))return fail('Check the email entries.',400);const emails=body.emails.map(x=>({...x,value:x.value.trim().toLowerCase()}));if(emails.some(x=>!/^\S+@\S+\.\S+$/.test(x.value))||emails.filter(x=>x.isPrimary).length>1)return fail('Check email addresses and primary selection.',400);update.emails=emails}
 if(body.phones!==undefined){if(!validMethods(body.phones,'phone'))return fail('Check the phone entries.',400);const phones=body.phones.map(x=>({...x,value:x.value.trim()}));if(phones.filter(x=>x.isPrimary).length>1)return fail('Choose one primary phone number.',400);update.phones=phones}
 try{
  await db.runTransaction(async tx=>{
   const client=await tx.get(clientRef),current=await tx.get(contactRef),all=await tx.get(clientRef.collection('contacts'))
   if(!client.exists||!current.exists)throw new Error('NOT_FOUND')
   if(body.isPrimaryContact===true){update.isPrimaryContact=true;for(const doc of all.docs)if(doc.id!==contactId&&doc.get('isPrimaryContact')===true)tx.update(doc.ref,{isPrimaryContact:false,updatedAt:FieldValue.serverTimestamp(),updatedBy:session.uid})}
   if(body.isPrimaryContact===false&&current.get('isPrimaryContact')===true)throw new Error('PRIMARY_REASSIGN')
   if(body.isActive===false&&current.get('isPrimaryContact')===true)throw new Error('PRIMARY_CONTACT')
   const currentData=current.data()??{},next={...currentData,...update}
   const emailList=(update.emails??currentData.emails??[]) as Method[],phoneList=(update.phones??currentData.phones??[]) as Method[]
   if(next.isPrimaryContact===true){tx.update(clientRef,{name:next.name??'',email:emailList.find(x=>x.isPrimary)?.value??emailList[0]?.value??'',telephone:phoneList.find(x=>x.isPrimary)?.value??phoneList[0]?.value??'',updatedAt:FieldValue.serverTimestamp(),updatedBy:session.uid})}
   tx.update(contactRef,update as FirebaseFirestore.UpdateData<FirebaseFirestore.DocumentData>)
   tx.create(activityRef,{type:'client.contact_updated',clientId:id,clientReference:client.get('reference')??id,contactId,contactName:next.name??'',changedFields:Object.keys(update).filter(k=>!['updatedAt','updatedBy'].includes(k)),actorUid:session.uid,actorEmail:session.email,actorName:session.name,createdAt:FieldValue.serverTimestamp()})
  })
  const saved=await contactRef.get(),data=saved.data()??{}
  const iso=(value:unknown)=>value instanceof Timestamp?value.toDate().toISOString():null
  return NextResponse.json({contact:{id:saved.id,name:data.name??'',jobTitle:data.jobTitle??'',department:data.department??'',contactRole:data.contactRole??'general',isBillingContact:data.isBillingContact===true,invoicePriority:data.invoicePriority??5,emails:data.emails??[],phones:data.phones??[],preferredChannel:data.preferredChannel??'email',notes:data.notes??'',isPrimaryContact:data.isPrimaryContact===true,isActive:data.isActive!==false,createdAt:iso(data.createdAt),updatedAt:iso(data.updatedAt)}},{headers:{'Cache-Control':'no-store'}})
 }catch(e){if(e instanceof Error&&e.message==='NOT_FOUND')return fail('Client contact not found.',404);if(e instanceof Error&&e.message==='PRIMARY_CONTACT')return fail('Assign another representative as primary before deactivating this contact.',409);if(e instanceof Error&&e.message==='PRIMARY_REASSIGN')return fail('Select another primary representative before removing this designation.',409);return fail('Contact changes could not be saved.',500)}
}
