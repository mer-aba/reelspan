import Link from 'next/link'
import { ArrowUpRight } from 'lucide-react'

import { company, services } from '@/data/site'
import { Brand } from './brand'

// ---------------------------------------------------------------------------
// Data
// ---------------------------------------------------------------------------

const companyLinks = [
  { label: 'About us', href: '/about' },
  { label: 'Our approach', href: '/approach' },
  { label: 'Selected work', href: '/work' },
  { label: 'Insights', href: '/insights' },
  { label: 'Pricing', href: '/pricing' },
  { label: 'Careers', href: '/careers' },
] as const

const legalLinks = [
  { label: 'Privacy', href: '/privacy' },
  { label: 'Terms', href: '/terms' },
  { label: 'Cookies', href: '/cookies' },
  { label: 'Accessibility', href: '/accessibility' },
] as const

// ---------------------------------------------------------------------------
// Footer
// ---------------------------------------------------------------------------

export function Footer() {
  return (
    <footer className="site-footer">
      <div className="footer-top container">
        <FooterBrand />
        <FooterServices />
        <FooterCompany />
        <FooterContact />
      </div>

      <div className="footer-bottom container">
        <span>
          © {new Date().getFullYear()} {company.legalName}. All rights reserved.
        </span>

        <div>
          {legalLinks.map(({ label, href }) => (
            <Link key={href} href={href}>
              {label}
            </Link>
          ))}
        </div>

        <span className="footer-location">EAST AFRICA / WORLDWIDE</span>
      </div>
    </footer>
  )
}

// ---------------------------------------------------------------------------
// Footer sections
// ---------------------------------------------------------------------------

function FooterBrand() {
  return (
    <div className="footer-brand">
      <Brand inverted />

      <p>
        Engineering digital possibilities.
        <br />
        Built for what&apos;s next.
      </p>

      <Link href="/start-a-project" className="footer-project">
        Have a project in mind? <ArrowUpRight size={16} />
      </Link>
    </div>
  )
}

function FooterServices() {
  return (
    <div className="footer-column">
      <h3>Services</h3>
      {services.map((service) => (
        <Link key={service.slug} href={`/services/${service.slug}`}>
          {service.title}
        </Link>
      ))}
    </div>
  )
}

function FooterCompany() {
  return (
    <div className="footer-column">
      <h3>Company</h3>
      {companyLinks.map(({ label, href }) => (
        <Link key={href} href={href}>
          {label}
        </Link>
      ))}
    </div>
  )
}

function FooterContact() {
  return (
    <div className="footer-column">
      <h3>Get in touch</h3>

      <a href={`mailto:${company.email}`}>{company.email}</a>
      <a href={`mailto:${company.salesEmail}`}>{company.salesEmail}</a>
      <a href={`tel:${company.phone}`}>{company.phoneDisplay}</a>

      {company.whatsapp && (
        <a
          href={`https://wa.me/${company.whatsapp}`}
          target="_blank"
          rel="noreferrer"
        >
          WhatsApp {company.whatsappDisplay}
        </a>
      )}

      <span>Uganda · Working worldwide</span>
    </div>
  )
}