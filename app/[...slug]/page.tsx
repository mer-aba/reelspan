import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { InteriorPage } from '@/components/site/sections'
import { services, projects, company } from '@/data/site'

const staticRoutes=['about','services','work','pricing','approach','careers','contact','start-a-project','privacy','terms','cookies','accessibility']
const allPaths=[...staticRoutes,...services.map(s=>`services/${s.slug}`),...projects.map(p=>`work/${p.slug}`)]
function validPath(slug:string[]){const path=slug.join('/');return allPaths.includes(path)}
export function generateStaticParams(){return allPaths.map(path=>({slug:path.split('/')}))}
export async function generateMetadata({params}:{params:Promise<{slug:string[]}>}):Promise<Metadata>{const {slug}=await params;const path=slug.join('/');const label=path.replaceAll('-',' ');const service=path.startsWith('services/')?services.find(item=>item.slug===slug[1]):undefined;const project=path.startsWith('work/')?projects.find(item=>item.slug===slug[1]):undefined;const pageTitles:Record<string,string>={about:'About us',services:'Services',work:'Selected work',pricing:'Pricing',approach:'Our approach',careers:'Careers',contact:'Contact', 'start-a-project':'Start a project',privacy:'Privacy policy',terms:'Terms of use',cookies:'Cookie policy',accessibility:'Accessibility'};const title=service?.title??project?.name??pageTitles[path]??label.replace(/\b\w/g,c=>c.toUpperCase());const description=service?.short??project?.description??(path==='privacy'||path==='terms'||path==='cookies'||path==='accessibility'?`${title} — a working draft for ${company.legalName}, pending review.`:`${company.description} ${title}.`);const canonical=`${company.domain}/${path}`;return {title,description,alternates:{canonical},openGraph:{title,description,url:canonical,siteName:company.name,type:'website'},twitter:{card:'summary_large_image',title,description}}}
export default async function Page({params}:{params:Promise<{slug:string[]}>}){const {slug}=await params;if(!validPath(slug))notFound();return <InteriorPage slug={slug}/>}
