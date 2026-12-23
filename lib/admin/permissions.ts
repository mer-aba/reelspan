import type { AdminRole } from './roles'

export type AdminSectionKey = 'enquiries' | 'leads' | 'clients' | 'insights' | 'quotations' | 'invoices' | 'projects' | 'tasks' | 'team' | 'activity' | 'settings' | 'notifications'

const permissions: Record<AdminSectionKey, AdminRole[]> = {
  enquiries: ['owner', 'administrator', 'sales', 'enquiries'],
  leads: ['owner', 'administrator', 'sales', 'enquiries'],
  clients: ['owner', 'administrator', 'sales', 'enquiries', 'project_manager', 'finance'],
  insights: ['owner', 'administrator', 'content_editor'],
  quotations: ['owner', 'administrator', 'sales', 'finance'],
  invoices: ['owner', 'administrator', 'finance'],
  projects: ['owner', 'administrator', 'project_manager'],
  tasks: ['owner', 'administrator', 'project_manager'],
  team: ['owner', 'administrator'],
  activity: ['owner', 'administrator'],
  settings: ['owner', 'administrator'],
  notifications: ['owner', 'administrator', 'sales', 'enquiries', 'project_manager', 'content_editor', 'finance'],
}

export function canAccessAdminSection(role: AdminRole, section: AdminSectionKey) {
  return permissions[section].includes(role)
}

export function canAccessAdminNavigation(role: AdminRole, href: string) {
  if (href === '/admin') return true
  const section = href.replace(/^\/admin\//, '') as AdminSectionKey
  return section in permissions && canAccessAdminSection(role, section)
}
