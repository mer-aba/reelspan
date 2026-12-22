'use client'

import { useEffect, useState, type ReactNode } from 'react'
import Link from 'next/link'
import Image from 'next/image'
import { usePathname, useRouter } from 'next/navigation'
import { signOut } from 'firebase/auth'
import { getFirebaseAuth } from '@/lib/firebase/client'
import { canAccessAdminNavigation } from '@/lib/admin/permissions'
import type { AdminRole } from '@/lib/admin/roles'

import {
  Activity,
  BookOpenText,
  ChevronDown,
  CircleAlert,
  FileText,
  FolderKanban,
  Inbox,
  LayoutDashboard,
  ListChecks,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  ReceiptText,
  Search,
  Settings2,
  Target,
  Users,
  UsersRound,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import styles from './admin-shell.module.css'
import { AdminNotificationBell } from './admin-notification-bell'

type AdminSession = { uid: string; email: string; name: string; role: AdminRole }

const navigationGroups = [
  {
    label: 'Workspace',
    items: [
      { label: 'Overview', href: '/admin', icon: LayoutDashboard },
      { label: 'Enquiries', href: '/admin/enquiries', icon: Inbox },
      { label: 'Leads', href: '/admin/leads', icon: Target },
      { label: 'Clients', href: '/admin/clients', icon: Users },
    ],
  },
  {
    label: 'Content & finance',
    items: [
      { label: 'Insights', href: '/admin/insights', icon: BookOpenText },
      { label: 'Quotations', href: '/admin/quotations', icon: FileText },
      { label: 'Invoices & receipts', href: '/admin/invoices', icon: ReceiptText },
    ],
  },
  {
    label: 'Delivery',
    items: [
      { label: 'Projects', href: '/admin/projects', icon: FolderKanban },
      { label: 'Tasks', href: '/admin/tasks', icon: ListChecks },
    ],
  },
  {
    label: 'Company',
    items: [
      { label: 'Team', href: '/admin/team', icon: UsersRound },
      { label: 'Activity', href: '/admin/activity', icon: Activity },
      { label: 'Notifications', href: '/admin/notifications', icon: Bell },
      { label: 'Settings', href: '/admin/settings', icon: Settings2 },
    ],
  },
]

const allNavigationItems = navigationGroups.flatMap((group) => group.items)

export function AdminShell({ children, session }: { children: ReactNode; session?: AdminSession }) {
  const pathname = usePathname()
  const router = useRouter()
  const [collapsed, setCollapsed] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)
  const [isNarrow, setIsNarrow] = useState(false)
  const isSignIn = pathname === '/admin/sign-in' || pathname === '/admin/verify-email' || pathname === '/admin/account-action' || pathname === '/admin/security/mfa-notification'

  useEffect(() => {
    const mediaQuery = window.matchMedia('(max-width: 820px)')
    const syncViewport = () => {
      setIsNarrow(mediaQuery.matches)
      if (!mediaQuery.matches) setMobileOpen(false)
    }

    syncViewport()
    mediaQuery.addEventListener('change', syncViewport)
    return () => mediaQuery.removeEventListener('change', syncViewport)
  }, [])

  const sidebarHidden = isNarrow && !mobileOpen

  if (isSignIn) {
    return (
      <div className={cn('admin-root', styles.authShell)}>
        <header className={styles.authHeader}>
          <Link href="/admin" className={styles.brand} aria-label="Reel Span Digital admin preview">
            <Image src="/logo-symbol.png" alt="" width={40} height={40} className={styles.brandMark} priority />
            <span className={styles.brandCopy}>reel span<span>.</span><small>OPERATIONS</small></span>
          </Link>
          <span className={styles.previewPill}>SECURE TEAM ACCESS</span>
        </header>
        <main id="main-content" className={styles.authMain}>{children}</main>
        <footer className={styles.authFooter}>REEL SPAN DIGITAL LIMITED <span>INTERNAL TEAM WORKSPACE</span></footer>
      </div>
    )
  }

  const pageTitle = allNavigationItems.find((item) => {
    if (item.href === '/admin') return pathname === item.href
    return pathname === item.href || pathname.startsWith(`${item.href}/`)
  })?.label ?? 'Overview'

  return (
    <div className={cn('admin-root', styles.appShell, collapsed && styles.isCollapsed, mobileOpen && styles.mobileOpen)}>
      {mobileOpen && (
        <button
          className={styles.backdrop}
          type="button"
          aria-label="Close navigation"
          onClick={() => setMobileOpen(false)}
        />
      )}
      <aside className={styles.sidebar} aria-label="Admin workspace" aria-hidden={sidebarHidden ? true : undefined} inert={sidebarHidden ? true : undefined}>
        <div className={styles.brandRow}>
          <Link href="/admin" className={styles.brand} aria-label="Reel Span Digital admin overview">
            <Image src="/logo-symbol.png" alt="" width={40} height={40} className={styles.brandMark} priority />
            <span className={styles.brandCopy}>reel span<span>.</span><small>OPERATIONS</small></span>
          </Link>
          <Button
            variant="ghost"
            size="icon"
            className={styles.collapseButton}
            type="button"
            onClick={() => setCollapsed((value) => !value)}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            aria-expanded={!collapsed}
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {collapsed ? <PanelLeftOpen aria-hidden="true" /> : <PanelLeftClose aria-hidden="true" />}
          </Button>
        </div>

        <div className={styles.workspaceMarker}>
          <span className={styles.markerDot} aria-hidden="true" />
          <div className={styles.workspaceCopy}><strong>Internal workspace</strong><span>{session ? "Authenticated session" : "Team sign-in"}</span></div>
          <ChevronDown className={styles.workspaceChevron} aria-hidden="true" />
        </div>

        <nav className={styles.navigation} aria-label="Main navigation">
          {navigationGroups.map((group) => ({ ...group, items: group.items.filter((item) => session && canAccessAdminNavigation(session.role, item.href)) })).filter((group) => group.items.length > 0).map((group) => (
            <div className={styles.navGroup} key={group.label}>
              <p className={styles.groupLabel}>{group.label}</p>
              {group.items.map((item) => {
                const Icon = item.icon
                const active = item.href === '/admin' ? pathname === item.href : pathname === item.href || pathname.startsWith(`${item.href}/`)
                return (
                  <Link
                    className={cn(styles.navLink, active && styles.navLinkActive)}
                    href={item.href}
                    key={item.href}
                    aria-current={active ? 'page' : undefined}
                    onClick={() => setMobileOpen(false)}
                    title={collapsed ? item.label : undefined}
                  >
                    <Icon aria-hidden="true" />
                    <span className={styles.navLabel}>{item.label}</span>
                  </Link>
                )
              })}
            </div>
          ))}
        </nav>

        <div className={styles.sidebarFoot}>
          <span className={styles.footIcon} aria-hidden="true"><CircleAlert /></span>
          <div className={styles.footCopy}><strong>{session ? "Authenticated workspace" : "Sign-in required"}</strong><span>{session ? "Your access is verified" : "Team access only"}</span></div>
        </div>
      </aside>

      <div className={styles.mainColumn}>
        <header className={styles.topbar}>
          <Button
            variant="ghost"
            size="icon"
            className={styles.mobileMenuButton}
            type="button"
            onClick={() => setMobileOpen((value) => !value)}
            aria-label={mobileOpen ? 'Close navigation' : 'Open navigation'}
            aria-expanded={mobileOpen}
          >
            <Menu aria-hidden="true" />
          </Button>
          <div className={styles.topbarTitle}>
            <span>REEL SPAN DIGITAL</span>
            <strong>{pageTitle}</strong>
          </div>
          <div className={styles.topbarActions}>
            <Button variant="outline" className={styles.searchButton} disabled title="Search will be available after Firebase setup">
              <Search data-icon="inline-start" aria-hidden="true" />
              <span>Search workspace</span>
              <kbd>⌘ K</kbd>
            </Button>
            <Button variant="ghost" size="icon" className={styles.notificationButton} disabled aria-label="Notifications unavailable until setup" title="Notifications are not connected">
              <Bell aria-hidden="true" />
            </Button>
            <span className={styles.topbarDivider} aria-hidden="true" />
            <div className={styles.accountLink}>
              <span className={styles.accountMark} aria-hidden="true">{session?.name.slice(0, 1).toUpperCase() ?? "—"}</span>
              <span className={styles.accountCopy}><strong>{session?.name ?? "Team account"}</strong><small>{session?.role.replaceAll("_", " ") ?? "Sign in"}</small></span>
            </div>
          </div>
        </header>

        <div className={styles.previewNotice} role="status">
          <CircleAlert aria-hidden="true" />
          <p><strong>Secure workspace</strong><span> Your team session is verified. Business modules are being connected in stages.</span></p>
          <button type="button" onClick={async () => { const response = await fetch("/api/admin/session", { method: "DELETE" }); if (!response.ok) return; await signOut(getFirebaseAuth()); router.replace("/admin/sign-in"); router.refresh() }}>Sign out</button>
        </div>

        <main id="main-content" className={styles.pageContent}>{children}</main>
        <footer className={styles.appFooter}>
          <span>RSD / INTERNAL OPERATIONS</span>
          <span>REEL SPAN DIGITAL · INTERNAL</span>
        </footer>
      </div>
    </div>
  )
}
