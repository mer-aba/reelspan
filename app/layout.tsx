// app/layout.tsx
import { Analytics } from '@vercel/analytics/next'
import type { Metadata, Viewport } from 'next'
import { Inter, Space_Grotesk, IBM_Plex_Mono } from 'next/font/google'

import { Header } from '@/components/site/header'
import { Footer } from '@/components/site/footer'
import { company } from '@/data/site'

import './globals.css'

// ---------------------------------------------------------------------------
// Fonts
// ---------------------------------------------------------------------------

const display = Space_Grotesk({
  subsets: ['latin'],
  variable: '--font-display',
  display: 'swap',
})

const body = Inter({
  subsets: ['latin'],
  variable: '--font-body',
  display: 'swap',
})

const mono = IBM_Plex_Mono({
  subsets: ['latin'],
  weight: ['400', '500'],
  variable: '--font-code',
  display: 'swap',
})

// ---------------------------------------------------------------------------
// Metadata
// ---------------------------------------------------------------------------

const siteTitle = `${company.name} — ${company.tagline.replace(/\.$/, '')}`

export const metadata: Metadata = {
  metadataBase: new URL(company.domain),

  title: {
    default: siteTitle,
    template: `%s | ${company.name}`,
  },

  description: company.description,
  applicationName: company.name,
  generator: 'Next.js',

keywords: [
  // Brand
  'Reel Span Digital',
  'RSDL',

  // Services
  'software engineering Uganda',
  'web development Uganda',
  'digital transformation East Africa',
  'AI automation',
  'technology consulting',
  'custom software development',
  'mobile app development',
  'cloud infrastructure Uganda',

  // Tech stack (a few high-intent ones)
  'Next.js development',
  'React development',
  'TypeScript development',
  'Python development',
  'AWS consultant East Africa',
  'OpenAI integration',
  'LangChain development',

  // Geo
  'software company Kampala',
  'technology company Uganda',
  'software development South Sudan',
],

  authors: [{ name: company.legalName, url: company.domain }],
  creator: company.name,
  publisher: company.legalName,

  alternates: { canonical: '/' },

  // ---- Icons --------------------------------------------------------------
  icons: {
    icon: [
      { url: '/favicon-32x32.png', type: 'image/png', sizes: '32x32' },
      { url: '/favicon-16x16.png', type: 'image/png', sizes: '16x16' },
    ],
    apple: [
      { url: '/apple-touch-icon.png', sizes: '180x180', type: 'image/png' },
    ],
    shortcut: '/favicon-32x32.png',
  },

  // ---- PWA manifest -------------------------------------------------------
  manifest: '/site.webmanifest',

  // ---- Open Graph ---------------------------------------------------------
  openGraph: {
    type: 'website',
    locale: 'en_UG',
    url: company.domain,
    siteName: company.name,
    title: siteTitle,
    description: company.description,
    images: [
      {
        url: '/og-image.png',
        width: 1200,
        height: 630,
        alt: `${company.name} — ${company.tagline}`,
      },
    ],
  },

  // ---- Twitter / X --------------------------------------------------------
  twitter: {
    card: 'summary_large_image',
    title: siteTitle,
    description: company.description,
    images: ['/og-image.png'],
    // creator: '@yourhandle', // ← add once you have an X handle
  },

  // ---- Robots -------------------------------------------------------------
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-video-preview': -1,
      'max-image-preview': 'large',
      'max-snippet': -1,
    },
  },

  // ---- Verification (fill when available) --------------------------------
  // verification: {
  //   google: 'your-google-verification-code',
  // },
}

export const viewport: Viewport = {
  colorScheme: 'light',
  themeColor: '#FAFAF8',
  width: 'device-width',
  initialScale: 1,
}

// ---------------------------------------------------------------------------
// Structured Data (JSON-LD)
// ---------------------------------------------------------------------------

const organizationJsonLd = {
  '@context': 'https://schema.org',
  '@type': 'Organization',
  '@id': `${company.domain}/#organization`,
  name: company.legalName,
  alternateName: [company.name, company.shortName],
  url: company.domain,
  email: company.email,
  telephone: company.phone,
  description: company.description,
  slogan: company.tagline,
  logo: {
    '@type': 'ImageObject',
    url: `${company.domain}/apple-touch-icon.png`,
    width: 180,
    height: 180,
  },
  areaServed: [
    { '@type': 'Country', name: 'Uganda' },
    { '@type': 'Country', name: 'South Sudan' },
    { '@type': 'Place', name: 'East Africa' },
    'Worldwide',
  ],
  address: {
    '@type': 'PostalAddress',
    addressCountry: 'UG',
  },
  contactPoint: [
    {
      '@type': 'ContactPoint',
      contactType: 'customer service',
      email: company.email,
      telephone: company.phone,
      availableLanguage: ['en'],
    },
    {
      '@type': 'ContactPoint',
      contactType: 'sales',
      email: company.salesEmail,
      telephone: company.phone,
      availableLanguage: ['en'],
    },
  ],
  knowsAbout: [
    'Software engineering',
    'Web development',
    'AI and automation',
    'Cloud infrastructure',
    'Technology consulting',
    'Branding and digital growth',
  ],
  // sameAs: [
  //   'https://twitter.com/yourhandle',
  //   'https://linkedin.com/company/reelspandigital',
  // ],
}

// ---------------------------------------------------------------------------
// Layout
// ---------------------------------------------------------------------------

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html
      lang="en"
      className={`${display.variable} ${body.variable} ${mono.variable} bg-background`}
    >
      <body className="antialiased font-sans">
        <a className="skip-link" href="#main-content">
          Skip to content
        </a>

        <Header />

        {children}

        <Footer />

        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(organizationJsonLd) }}
        />

      </body>
    </html>
  )
}