import type { MetadataRoute } from 'next'
import { company, services, projects } from '@/data/site'

export default function sitemap(): MetadataRoute.Sitemap {
  const fixed = ['', 'about', 'approach', 'services', 'work', 'pricing', 'insights', 'careers', 'contact', 'start-a-project'].map((path) => ({
    url: path ? company.domain + '/' + path : company.domain,
    lastModified: new Date(),
    changeFrequency: 'monthly' as const,
    priority: path === '' ? 1 : path === 'services' || path === 'work' ? 0.8 : 0.6,
  }))
  const detail = [
    ...services.map((service) => 'services/' + service.slug),
    ...projects.map((project) => 'work/' + project.slug),
  ].map((path) => ({
    url: company.domain + '/' + path,
    lastModified: new Date(),
    changeFrequency: 'monthly' as const,
    priority: 0.6,
  }))
  return [...fixed, ...detail]
}
