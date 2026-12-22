import Link from 'next/link'
import { Button } from '@/components/ui/button'
import {
  ArrowRight,
  BookOpenText,
  CalendarClock,
  CircleAlert,
  FileText,
  Inbox,
  ListChecks,
  Plus,
  Search,
  Settings2,
  ShieldCheck,
  Target,
  Users,
  type LucideIcon,
} from 'lucide-react'
import styles from './admin-pages.module.css'
import { AdminSignInForm } from './admin-sign-in-form'
import { AdminEnquiries } from './admin-enquiries'
import { AdminClients } from './admin-clients'
import { AdminLeads } from './admin-leads'
import { AdminLeadCreate } from './admin-lead-create'
import { AdminProjects } from './admin-projects'
import { AdminInvoices } from './admin-invoices'
import { AdminQuotations } from './admin-quotations'
import { AdminTasks } from './admin-tasks'
import { AdminOverviewLive } from './admin-overview-live'

type AdminSection = 'enquiries' | 'leads' | 'clients' | 'insights' | 'quotations' | 'invoices' | 'projects' | 'tasks' | 'team' | 'activity' | 'settings'

type SectionConfig = {
  title: string
  area: string
  description: string
  action: string
  icon: LucideIcon
  columns: string[]
  emptyTitle: string
  emptyDescription: string
  workflow?: string[]
  reference?: string
  roles?: string[]
}

const sectionContent: Record<AdminSection, SectionConfig> = {
  enquiries: {
    title: 'Enquiries', area: 'CRM / INBOX', description: 'Review new website enquiries, assign follow-ups, and move opportunities through your sales pipeline.', action: 'New enquiry', icon: Inbox,
    columns: ['Enquiry', 'Contact', 'Type', 'Status', 'Received'], emptyTitle: 'Your enquiry inbox is ready', emptyDescription: 'Existing Contact and Start a Project submissions will appear here after Firebase is connected. No sample enquiries are shown.',
    workflow: ['New', 'Under review', 'Awaiting information', 'Preparing quotation', 'Quotation sent', 'Accepted / declined'],
  },
  leads: {
    title: 'Leads', area: 'CRM / PIPELINE', description: 'Qualify website enquiries, manage opportunities, and keep the next commercial action visible.', action: 'New lead', icon: Target,
    columns: ['Lead', 'Organisation', 'Interest', 'Stage', 'Next follow-up'], emptyTitle: 'No leads yet', emptyDescription: 'Website enquiries will be added to the lead pipeline automatically.',
    workflow: ['New', 'Contacted', 'Qualified', 'Proposal in progress', 'Proposal sent', 'Negotiation', 'Won / Lost / Nurturing'],
  },
  clients: {
    title: 'Clients', area: 'CRM / DIRECTORY', description: 'Keep client contacts, organisations, conversations, documents, and project history together.', action: 'Add client', icon: Users,
    columns: ['Client', 'Primary contact', 'Email', 'Projects', 'Last activity'], emptyTitle: 'No client records loaded', emptyDescription: 'Connect Firestore to see client profiles and related records. Duplicate checks will run against live client data once configured.',
  },
  insights: {
    title: 'Insights', area: 'PUBLISHING / CMS', description: 'Create and manage articles published in the Insights section of the public Reel Span website.', action: 'New article', icon: BookOpenText,
    columns: ['Article', 'Author', 'Category', 'Status', 'Updated'], emptyTitle: 'Editorial workspace ready', emptyDescription: 'Articles and revisions will load from the configured content store. Publishing and uploads remain disabled in this preview.',
    workflow: ['Draft', 'Review', 'Scheduled', 'Published', 'Archived'],
  },
  quotations: {
    title: 'Quotations', area: 'FINANCE / DOCUMENTS', description: 'Prepare branded quotations, track decisions, and preserve document revisions for each client.', action: 'New quotation', icon: FileText,
    columns: ['Reference', 'Client', 'Title', 'Total', 'Valid until', 'Status'], emptyTitle: 'No quotations loaded', emptyDescription: 'Quotation records, pricing, and revision history will appear here after the secure Firestore connection is configured.',
    workflow: ['Draft', 'Sent', 'Accepted', 'Declined', 'Expired', 'Cancelled'], reference: 'RSD-QUO-MMYY-001',
  },
  invoices: {
    title: 'Invoices & Receipts', area: 'FINANCE / DOCUMENTS', description: 'Manage invoices, record payments manually, and issue branded receipts without a payment gateway.', action: 'New invoice', icon: FileText,
    columns: ['Reference', 'Client', 'Related project', 'Amount', 'Due date', 'Status'], emptyTitle: 'No financial documents loaded', emptyDescription: 'Invoice, payment, and receipt records will be read from Firestore when it is connected. No financial totals are simulated.',
    workflow: ['Unpaid', 'Partially paid', 'Paid', 'Overdue'], reference: 'RSD-INV-MMYY-001 · RSD-REC-MMYY-001',
  },
  projects: {
    title: 'Projects', area: 'DELIVERY / PORTFOLIO', description: 'Coordinate client projects, owners, scope, delivery status, and upcoming milestones.', action: 'New project', icon: ListChecks,
    columns: ['Project', 'Client', 'Manager', 'Priority', 'Target date', 'Status'], emptyTitle: 'No active projects loaded', emptyDescription: 'Projects and milestones will appear here once Firebase is configured. Accepted quotations can later be converted without re-entering scope.',
    workflow: ['Planning', 'In progress', 'On hold', 'Under review', 'Completed', 'Cancelled'],
  },
  tasks: {
    title: 'Tasks', area: 'DELIVERY / WORK QUEUE', description: 'See assigned work, due dates, reviews, and overdue tasks across the team.', action: 'New task', icon: CalendarClock,
    columns: ['Task', 'Project', 'Assignee', 'Due date', 'Priority', 'Status'], emptyTitle: 'Your task list is clear', emptyDescription: 'No tasks are being fabricated for this preview. Assigned work and due dates will populate from the project data store.',
    workflow: ['To do', 'In progress', 'In review', 'Completed'],
  },
  team: {
    title: 'Team', area: 'COMPANY / ACCESS', description: 'Manage invited team accounts and the roles that determine access to each workspace module.', action: 'Invite team member', icon: Users,
    columns: ['Team member', 'Email', 'Role', 'Account status', 'Last active'], emptyTitle: 'No team accounts displayed', emptyDescription: 'Team membership and permissions are not loaded in this front-end preview. Public registration is intentionally not provided.',
    roles: ['Owner', 'Administrator', 'Sales', 'Project Manager', 'Content Editor', 'Finance'],
  },
  activity: {
    title: 'Activity', area: 'COMPANY / AUDIT LOG', description: 'Review an attributable history of important changes across enquiries, clients, documents, and delivery.', action: 'Export activity', icon: CircleAlert,
    columns: ['Event', 'Record', 'Actor', 'Date', 'Details'], emptyTitle: 'Audit history will appear here', emptyDescription: 'This view will read server-recorded events after Firebase authorization and audit logging are implemented. No sample events are shown.',
  },
  settings: {
    title: 'Settings', area: 'COMPANY / CONFIGURATION', description: 'Configure company identity, document defaults, currencies, tax rules, permissions, and notifications.', action: 'Save settings', icon: ShieldCheck,
    columns: [], emptyTitle: '', emptyDescription: '',
  },
}

export function isAdminSection(section: string): section is AdminSection {
  return Object.prototype.hasOwnProperty.call(sectionContent, section)
}

function PageHeading({ title, area, description, action, Icon }: { title: string; area: string; description: string; action?: string; Icon: LucideIcon }) {
  return (
    <div className={styles.pageHeading}>
      <div>
        <p className={`${styles.eyebrow} ${styles.pageEyebrow} font-mono`}><Icon aria-hidden="true" />{area}</p>
        <h1 className={`${styles.pageTitle} font-serif`}>{title}</h1>
        <p className={styles.pageDescription}>{description}</p>
      </div>
      {action && <Button disabled title="This action will be enabled after Firebase setup" className={styles.primaryAction}>
        <Plus data-icon="inline-start" aria-hidden="true" />{action}
      </Button>}
    </div>
  )
}

function EmptyState({ title, description }: { title: string; description: string }) {
  return (
    <div className={styles.emptyState}>
      <span className={styles.emptyIcon} aria-hidden="true"><CircleAlert /></span>
      <h3 className={`${styles.emptyTitle} font-serif`}>{title}</h3>
      <p>{description}</p>
    </div>
  )
}

export function AdminOverview() { return <AdminOverviewLive /> }

export function AdminSectionPage({ section }: { section: AdminSection }) {
  const config = sectionContent[section]
  const Icon = config.icon

  if (section === 'leads') {
    return (
      <div className={styles.page}>
        <PageHeading title={config.title} area={config.area} description={config.description} Icon={Icon} />
        <AdminLeadCreate />
        <AdminLeads />
      </div>
    )
  }

  if (section === 'clients') {
    return (
      <div className={styles.page}>
        <PageHeading title={config.title} area={config.area} description={config.description} Icon={Icon} />
        <AdminClients />
      </div>
    )
  }

  if (section === 'quotations') {
    return <div className={styles.page}><PageHeading title={config.title} area={config.area} description={config.description} Icon={Icon} /><AdminQuotations /></div>
  }

  if (section === 'invoices') {
    return <div className={styles.page}><PageHeading title={config.title} area={config.area} description={config.description} Icon={Icon} /><AdminInvoices /></div>
  }

  if (section === 'tasks') {
    return <div className={styles.page}><PageHeading title={config.title} area={config.area} description={config.description} Icon={Icon} /><AdminTasks /></div>
  }

  if (section === 'projects') {
    return <div className={styles.page}><PageHeading title={config.title} area={config.area} description={config.description} Icon={Icon} /><AdminProjects /></div>
  }

  if (section === 'enquiries') {
    return (
      <div className={styles.page}>
        <PageHeading title={config.title} area={config.area} description={config.description} Icon={Icon} />
        <AdminEnquiries />
      </div>
    )
  }

  return (
    <div className={styles.page}>
      <PageHeading title={config.title} area={config.area} description={config.description} action={config.action} Icon={Icon} />

      {section === 'settings' ? (
        <SettingsPreview />
      ) : (
        <>
          {config.workflow && (
            <section className={styles.workflowPanel} aria-label={`${config.title} workflow states`}>
              <div className={styles.workflowHeading}><h2 className={`${styles.subheading} font-serif`}>Workflow</h2><span>Configured statuses</span></div>
              <div className={styles.workflowList}>
                {config.workflow.map((step, index) => <span className={styles.workflowStep} key={step}><span>{step}</span>{index < config.workflow!.length - 1 && <span className={styles.workflowArrow} aria-hidden="true">→</span>}</span>)}
              </div>
            </section>
          )}

          <section className={styles.listPanel} aria-labelledby="records-heading">
            <div className={styles.listPanelHead}>
              <div><p className={`${styles.eyebrow} font-mono`}>{section === 'insights' ? 'EDITORIAL LIBRARY' : section === 'activity' ? 'RECORD OF CHANGES' : 'RECORDS'}</p><h2 id="records-heading" className={`${styles.sectionTitle} font-serif`}>{section === 'insights' ? 'Articles' : config.title}</h2></div>
              <span className={styles.dataNote}><CircleAlert aria-hidden="true" />No live records</span>
            </div>
            <div className={styles.filtersRow}>
              <label className={styles.searchField}>
                <Search aria-hidden="true" />
                <span className="sr-only">Search {config.title}</span>
                <input type="search" disabled placeholder={`Search ${config.title.toLowerCase()}`} />
              </label>
              <Button variant="outline" disabled title="Filters will be enabled when records are connected">All statuses</Button>
            </div>
            <div className={styles.tableWrap}>
              <table>
                <thead><tr>{config.columns.map((column) => <th scope="col" key={column}>{column}</th>)}</tr></thead>
                <tbody><tr><td colSpan={config.columns.length}><EmptyState title={config.emptyTitle} description={config.emptyDescription} /></td></tr></tbody>
              </table>
            </div>
          </section>

          {(config.reference || config.roles || section === 'insights') && (
            <section className={styles.supportPanel} aria-label="Module setup information">
              {config.reference && <div className={styles.referenceBlock}><span className={`${styles.eyebrow} font-mono`}>REFERENCE FORMAT</span><code className="font-mono">{config.reference}</code><p>Reference pattern from the brief; no document numbers have been generated.</p></div>}
              {config.roles && <div className={styles.referenceBlock}><span className={`${styles.eyebrow} font-mono`}>ROLE DEFINITIONS</span><div className={styles.roleList}>{config.roles.map((role) => <span key={role}>{role}</span>)}</div><p>These are role names only. Access rules will be enforced on the server after Firebase is connected.</p></div>}
              {section === 'insights' && <div className={styles.referenceBlock}><span className={`${styles.eyebrow} font-mono`}>EDITORIAL SCOPE</span><p>Article body, featured image, author, categories, tags, SEO metadata, scheduled publishing, archive, and revision history.</p><p className={styles.subtleNote}>Editor and media controls are not wired to storage in this preview.</p></div>}
            </section>
          )}
        </>
      )}
    </div>
  )
}

function SettingsPreview() {
  const groups = [
    { title: 'Company identity', body: 'Legal name, contact details, logo, and document branding.' },
    { title: 'Currencies & tax', body: 'Supported currencies, default currency, and configurable tax rules.' },
    { title: 'Document numbering', body: 'Quotation, invoice, and receipt reference formats.' },
    { title: 'Terms & notes', body: 'Quotation validity, payment terms, and reusable document notes.' },
    { title: 'Team permissions', body: 'Role capabilities and module-level access controls.' },
    { title: 'Notifications', body: 'In-app event preferences and operational reminders.' },
  ]

  return (
    <>
      <div className={styles.settingsNotice}><ShieldCheck aria-hidden="true" /><p><strong>Configuration is not loaded.</strong> Business settings will be retrieved from the existing Firebase project; no tax or financial assumptions are pre-filled.</p></div>
      <div className={styles.settingsGrid}>
        {groups.map((group) => (
          <article className={styles.settingCard} key={group.title}>
            <div className={styles.settingIcon} aria-hidden="true"><Settings2 /></div>
            <div><h2 className={`${styles.subheading} font-serif`}>{group.title}</h2><p>{group.body}</p><span>Waiting for Firebase setup</span></div>
            <Button variant="outline" disabled title="Settings will be editable after Firebase setup">Configure</Button>
          </article>
        ))}
      </div>
    </>
  )
}

export function AdminSignIn() { return <AdminSignInForm /> }
