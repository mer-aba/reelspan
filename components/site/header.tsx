'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { ArrowUpRight, ChevronDown, Menu, X } from 'lucide-react'

import { nav } from '@/data/site'
import { Brand } from './brand'

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

type NavItem = (typeof nav)[number]

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

const slugify = (label: string) => label.toLowerCase().replace(/[^a-z0-9]+/g, '-')

// ---------------------------------------------------------------------------
// Header
// ---------------------------------------------------------------------------

export function Header() {
  const [open, setOpen] = useState<string | null>(null)
  const [mobileOpen, setMobileOpen] = useState(false)

  // Lock body scroll while the mobile menu is open,
  // and close everything on Escape.
  useEffect(() => {
    document.body.style.overflow = mobileOpen ? 'hidden' : ''

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(null)
        setMobileOpen(false)
      }
    }

    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.body.style.overflow = ''
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [mobileOpen])

  return (
    <header className="site-header">
      <div className="nav-wrap">
        <Brand />

        {/* ----------------------------- Desktop ----------------------------- */}
        <nav className="desktop-nav" aria-label="Main navigation">
          {nav.map((item) => (
            <DesktopNavItem
              key={item.label}
              item={item}
              open={open}
              setOpen={setOpen}
            />
          ))}
        </nav>

        {/* ---------------------------- Actions ------------------------------ */}
        <Link className="button button-dark nav-cta" href="/start-a-project">
          Start a project <ArrowUpRight size={15} />
        </Link>

        <button
          className="mobile-toggle"
          aria-label={mobileOpen ? 'Close navigation' : 'Open navigation'}
          aria-expanded={mobileOpen}
          onClick={() => setMobileOpen((v) => !v)}
        >
          {mobileOpen ? <X /> : <Menu />}
        </button>
      </div>

      {/* ------------------------------ Mobile ------------------------------- */}
      {mobileOpen && (
        <nav className="mobile-nav" aria-label="Mobile navigation">
          {nav.map((item) => (
            <MobileNavItem
              key={item.label}
              item={item}
              open={open}
              setOpen={setOpen}
              closeMobile={() => setMobileOpen(false)}
            />
          ))}

          <Link
            className="button button-blue mobile-cta"
            onClick={() => setMobileOpen(false)}
            href="/start-a-project"
          >
            Start a project <ArrowUpRight size={16} />
          </Link>
        </nav>
      )}
    </header>
  )
}

// ---------------------------------------------------------------------------
// Desktop nav item
// ---------------------------------------------------------------------------

function DesktopNavItem({
  item,
  open,
  setOpen,
}: {
  item: NavItem
  open: string | null
  setOpen: (value: string | null) => void
}) {
  const isOpen = open === item.label
  const menuId = `nav-menu-${slugify(item.label)}`

  return (
    <div className="nav-item" onMouseLeave={() => setOpen(null)}>
      {item.children ? (
        <button
          className="nav-link"
          aria-expanded={isOpen}
          aria-controls={menuId}
          onClick={() => setOpen(isOpen ? null : item.label)}
          onMouseEnter={() => setOpen(item.label)}
        >
          {item.label}
          <ChevronDown size={14} />
        </button>
      ) : (
        <Link className="nav-link" href={item.href}>
          {item.label}
        </Link>
      )}

      {item.children && isOpen && (
        <div
          id={menuId}
          className={`nav-dropdown ${item.label === 'Services' ? 'wide' : ''}`}
          onMouseEnter={() => setOpen(item.label)}
        >
          {item.children.map((child, index) => (
            <Link
              key={child.href}
              href={child.href}
              onClick={() => setOpen(null)}
            >
              <span className="dropdown-index">
                {String(index + 1).padStart(2, '0')}
              </span>
              <span className="dropdown-copy">
                <span>{child.label}</span>
                <small>{child.description}</small>
              </span>
              <ArrowUpRight size={14} />
            </Link>
          ))}
        </div>
      )}
    </div>
  )
}

// ---------------------------------------------------------------------------
// Mobile nav item
// ---------------------------------------------------------------------------

function MobileNavItem({
  item,
  open,
  setOpen,
  closeMobile,
}: {
  item: NavItem
  open: string | null
  setOpen: (value: string | null) => void
  closeMobile: () => void
}) {
  const isOpen = open === item.label

  if (!item.children) {
    return (
      <div className="mobile-nav-group">
        <Link onClick={closeMobile} href={item.href}>
          {item.label}
        </Link>
      </div>
    )
  }

  return (
    <div className="mobile-nav-group">
      <button
        onClick={() => setOpen(isOpen ? null : item.label)}
        aria-expanded={isOpen}
      >
        {item.label}
        <ChevronDown size={17} />
      </button>

      {isOpen && (
        <div className="mobile-subnav">
          {item.children.map((child) => (
            <Link
              key={child.href}
              onClick={closeMobile}
              href={child.href}
            >
              {child.label}
            </Link>
          ))}
        </div>
      )}
    </div>
  )
}