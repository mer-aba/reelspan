import type { MetadataRoute } from 'next'
import { company } from '@/data/site'
export default function robots():MetadataRoute.Robots{return {rules:{userAgent:'*',allow:'/'},sitemap:`${company.domain}/sitemap.xml`}}
