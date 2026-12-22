import {NextRequest,NextResponse} from 'next/server'
import {FieldValue} from 'firebase-admin/firestore'
import {getFirebaseAdminDb} from '@/lib/firebase/admin'
import {getCurrentAdminSession} from '@/lib/admin/auth'
import {canAccessAdminSection} from '@/lib/admin/permissions'
export const runtime='nodejs'
export const dynamic='force-dynamic'
const fail=(m:string,s:number)=>NextResponse.json({error:m},{status:s,headers:{'Cache-Control':'no-store'}})
export async function POST(request:NextRequest){
 const session=await getCurrentAdminSession();if(!session)return fail('Authentication required.',401)
 if(!canAccessAdminSection(session.role,'leads'))return fail('You do not have access to leads.',403)
 if(request.headers.get('origin')!==request.nextUrl.origin)return fail('Invalid request origin.',403)
 try{
  const db=getFirebaseAdminDb(),snapshot=await db.collection('enquiries').where('source','==','website').limit(300).get()
  let created=0,linked=0,skipped=0
  for(const enquiryDoc of snapshot.docs){
   const enquiryRef=enquiryDoc.ref,leadRef=db.collection('leads').doc(),activityRef=db.collection('adminActivity').doc()
   try{
    const result=await db.runTransaction(async tx=>{
     const current=await tx.get(enquiryRef);if(!current.exists)return 'skipped'
     const data=current.data()??{}
     if(typeof data.leadId==='string')return 'skipped'
     if(!['contact','project'].includes(data.type)||typeof data.email!=='string')return 'skipped'
     const email=data.email.trim().toLowerCase();if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))return 'skipped'
     const matches=await tx.get(db.collection('leads').where('primaryEmail','==',email).limit(1)),existing=matches.docs[0]
     if(existing){const ids=Array.isArray(existing.get('sourceEnquiryIds'))?existing.get('sourceEnquiryIds') as string[]:[];tx.update(existing.ref,{sourceEnquiryIds:ids.includes(enquiryDoc.id)?ids:[...ids,enquiryDoc.id],lastEnquiryAt:FieldValue.serverTimestamp(),updatedAt:FieldValue.serverTimestamp()});tx.update(enquiryRef,{leadId:existing.id,leadReference:existing.get('reference')??existing.id,updatedAt:FieldValue.serverTimestamp()});tx.create(activityRef,{type:'lead.historical_enquiry_linked',leadId:existing.id,leadReference:existing.get('reference')??existing.id,enquiryId:enquiryDoc.id,actorUid:session.uid,actorEmail:session.email,actorName:session.name,createdAt:FieldValue.serverTimestamp()});return 'linked'}
     const reference='RSD-LEAD-'+leadRef.id.slice(0,8).toUpperCase()
     tx.create(leadRef,{reference,name:typeof data.name==='string'?data.name:'Unnamed contact',organisation:typeof data.organisation==='string'?data.organisation:'',primaryEmail:email,telephone:typeof data.telephone==='string'?data.telephone:'',country:typeof data.country==='string'?data.country:'',source:'website',sourceType:data.type,sourceEnquiryIds:[enquiryDoc.id],service:typeof data.service==='string'?data.service:'',topic:typeof data.topic==='string'?data.topic:'',message:typeof data.message==='string'?data.message:typeof data.description==='string'?data.description:'',objective:typeof data.objective==='string'?data.objective:'',budget:typeof data.budget==='string'?data.budget:'',timeline:typeof data.timeline==='string'?data.timeline:'',stage:'new',status:'open',estimatedValue:null,ownerUid:null,nextFollowUpAt:null,lostReason:'',clientId:null,clientReference:null,createdAt:FieldValue.serverTimestamp(),updatedAt:FieldValue.serverTimestamp(),lastEnquiryAt:FieldValue.serverTimestamp()})
     tx.update(enquiryRef,{leadId:leadRef.id,leadReference:reference,updatedAt:FieldValue.serverTimestamp()})
     tx.create(activityRef,{type:'lead.backfilled_from_enquiry',leadId:leadRef.id,leadReference:reference,enquiryId:enquiryDoc.id,actorUid:session.uid,actorEmail:session.email,actorName:session.name,createdAt:FieldValue.serverTimestamp()})
     return 'created'
    })
    if(result==='created')created++;else if(result==='linked')linked++;else skipped++
   }catch{skipped++}
  }
  return NextResponse.json({created,linked,skipped,scanned:snapshot.size},{headers:{'Cache-Control':'no-store'}})
 }catch{return fail('Historical enquiries could not be reconciled.',500)}
}
