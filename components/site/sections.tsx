import Link from 'next/link'
import { ArrowDownRight, ArrowRight, ArrowUpRight, MoveUpRight } from 'lucide-react'

import { company, prices, process, projects, services, technologies } from '@/data/site'

import { ContactContent, ProjectForm } from './forms'
import { HeroIllustration } from './hero-illustration'

// ===========================================================================
// Shared primitives
// ===========================================================================

export function SectionLabel({
  number,
  children,
}: {
  number: string
  children: React.ReactNode
}) {
  return (
    <div className="section-label font-mono">
      <span>{number} /</span>
      <span>{children}</span>
    </div>
  )
}

export function ArrowLink({
  href,
  children,
  light = false,
}: {
  href: string
  children: React.ReactNode
  light?: boolean
}) {
  return (
    <Link className={`text-link ${light ? 'text-link-light' : ''}`} href={href}>
      {children}
      <ArrowUpRight size={16} />
    </Link>
  )
}

// ===========================================================================
// Shared CTA
// ===========================================================================

export function CtaSection() {
  return (
    <section className="cta-section">
      <div className="container cta-inner">
        <span className="mono">LET&apos;S MAKE SOMETHING MATTER</span>

        <h2>
          The next big thing
          <br />
          starts with a conversation.
        </h2>

        <div className="cta-bottom">
          <p>
            Whether you are launching something new, improving an existing system
            or exploring what&apos;s possible, we would like to hear from you.
          </p>

          <div>
            <Link className="button button-blue" href="/start-a-project">
              Start your project <ArrowUpRight size={16} />
            </Link>
            <Link className="text-link text-link-light" href="/contact">
              Contact our team <ArrowUpRight size={16} />
            </Link>
          </div>
        </div>
      </div>
    </section>
  )
}

// ===========================================================================
// Home page
// ===========================================================================

export function HomePage() {
  return (
    <main id="main-content">
      <HomeHero />
      <HomeIntro />
      <HomeCapabilities />
      <HomeWork />
      <HomeApproach />
      <HomeTech />
      <HomePricing />
      <HomeInsights />
      <CtaSection />
    </main>
  )
}

function HomeHero() {
  return (
    <section className="hero container">
      <div className="hero-copy">
        <p className="eyebrow">
          <span className="eyebrow-dot" /> INDEPENDENT TECHNOLOGY COMPANY
        </p>

        <h1 className="font-serif">
          Engineering
          <br />
          digital <span>possibilities.</span>
        </h1>

        <p className="hero-intro">
          We design, build and maintain software, digital experiences and
          intelligent technology solutions that help ambitious organisations
          move forward.
        </p>

        <div className="hero-actions">
          <Link className="button button-blue" href="/start-a-project">
            Start a project <ArrowUpRight size={16} />
          </Link>
          <Link className="button button-outline" href="/work">
            Explore our work <ArrowRight size={16} />
          </Link>
        </div>

        <div className="hero-foot">
          <span>BASED IN UGANDA.</span>
          <span>BUILT FOR THE WORLD.</span>
        </div>
      </div>

      <HeroIllustration />
    </section>
  )
}

function HomeIntro() {
  return (
    <section className="intro-section section-pad">
      <div className="container intro-grid">
        <SectionLabel number="01">THE COMPANY</SectionLabel>

        <div className="intro-content">
          <h2>
            Technology is our craft.
            <br />
            <span>Progress is our purpose.</span>
          </h2>

          <div className="intro-bottom">
            <p>
              Reel Span Digital Limited partners with businesses, startups,
              institutions and organisations to transform complex challenges into
              practical, scalable digital solutions.
            </p>
            <ArrowLink href="/about">More about us</ArrowLink>
          </div>
        </div>
      </div>
    </section>
  )
}

function HomeCapabilities() {
  return (
    <section className="capabilities-section section-pad">
      <div className="container">
        <div className="section-head">
          <SectionLabel number="02">OUR CAPABILITIES</SectionLabel>
          <div>
            <h2>
              From ambition
              <br />
              to implementation.
            </h2>
            <p>
              Technology is most powerful when it solves the right problem. We
              bring strategy, design and engineering together to make it happen.
            </p>
          </div>
        </div>

        <div className="service-list">
          {services.map((service) => (
            <Link
              href={`/services/${service.slug}`}
              className="service-row"
              key={service.slug}
            >
              <span className="mono service-number">{service.number}</span>
              <h3>{service.title}</h3>
              <p>{service.short}</p>
              <ArrowUpRight className="service-arrow" size={19} />
            </Link>
          ))}
        </div>

        <div className="list-foot">
          <span>ONE PARTNER. FROM FIRST IDEA TO WHAT&apos;S NEXT.</span>
          <ArrowLink href="/services">Explore all services</ArrowLink>
        </div>
      </div>
    </section>
  )
}

function HomeWork() {
  return (
    <section className="work-section section-pad">
      <div className="container">
        <div className="section-head work-head">
          <SectionLabel number="03">SELECTED WORK</SectionLabel>
          <div>
            <h2>Ideas into impact.</h2>
            <p>A selection of digital experiences we&apos;ve helped bring to life.</p>
          </div>
        </div>

        <div className="project-grid">
          {projects.map((project, index) => (
            <ProjectCard key={project.slug} project={project} index={index} />
          ))}
        </div>

        <div className="work-foot">
          <span>SELECTED DIGITAL EXPERIENCES</span>
          <ArrowLink href="/work">View all work</ArrowLink>
        </div>
      </div>
    </section>
  )
}

function ProjectCard({
  project,
  index,
}: {
  project: (typeof projects)[number]
  index: number
}) {
  const number = `0${index + 1}`

  return (
    <Link
      href={`/work/${project.slug}`}
      className={`project-card project-${index + 1}`}
    >
      <div
        className="project-visual"
        role="img"
        aria-label={`${project.name} project visual placeholder; replace with an approved screenshot`}
      >
        <div className="browser-frame">
          <div className="browser-top">
            <div className="browser-dots">
              <i />
              <i />
              <i />
            </div>
            <span>{project.name.toLowerCase().replaceAll(' ', '')}.com</span>
            <span>↗</span>
          </div>

          <div className={`browser-preview preview-${index + 1}`}>
            <div className="preview-brand">{project.name}</div>
            <div className="preview-rule" />
            <div className="preview-heading">
              APPROVED
              <br />
              PROJECT VISUAL
            </div>
            <div className="preview-cta">
              SCREENSHOT PLACEHOLDER <ArrowRight size={13} />
            </div>
            <div className="preview-mark" />
          </div>
        </div>

        <span className="visual-index">PROJECT / {number}</span>
      </div>

      <div className="project-meta">
        <div>
          <span className="mono">
            {number} — {project.category}
          </span>
          <h3>{project.name}</h3>
        </div>
        <span className="project-link">
          <ArrowUpRight size={19} />
        </span>
      </div>
    </Link>
  )
}

function HomeApproach() {
  return (
    <section className="approach-section section-pad">
      <div className="container">
        <div className="section-head">
          <SectionLabel number="04">HOW WE WORK</SectionLabel>
          <div>
            <h2>
              Good engineering
              <br />
              starts with understanding.
            </h2>
            <p>
              Clear thinking and close collaboration at every stage. No black
              boxes—just a considered path from challenge to lasting solution.
            </p>
          </div>
        </div>

        <div className="process-list">
          {process.map(([title, description], index) => (
            <div className="process-item" key={title}>
              <span className="mono">0{index + 1}</span>
              <div>
                <h3>{title}</h3>
                <p>{description}</p>
              </div>
              <ArrowDownRight size={17} />
            </div>
          ))}
        </div>

        <ArrowLink href="/approach">Explore our approach</ArrowLink>
      </div>
    </section>
  )
}

function HomeTech() {
  return (
    <section className="tech-section">
      <div className="container tech-wrap">
        <div>
          <span className="mono">BUILT WITH INTENTION</span>
          <h2>
            The right tools
            <br />
            for the right work.
          </h2>
        </div>

        <div className="tech-groups">
          {technologies.map((group) => (
            <div className="tech-group" key={group.category}>
              <span className="mono tech-group-label">{group.category}</span>
              <div className="tech-list">
                {group.items.map((item) => (
                  <span key={item}>{item}</span>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}

function HomePricing() {
  return (
    <section className="pricing-section section-pad">
      <div className="container">
        <div className="section-head">
          <SectionLabel number="05">THE INVESTMENT</SectionLabel>
          <div>
            <h2>
              Solutions for every
              <br />
              stage of growth.
            </h2>
            <p>
              Clear starting points. Every engagement is scoped around your
              actual needs.
            </p>
          </div>
        </div>

        <div className="price-preview">
          {prices.map((price, index) => (
            <div className="price-row" key={price.name}>
              <span className="mono">0{index + 1}</span>
              <div>
                <h3>{price.name}</h3>
                <p>{price.note}</p>
              </div>
              <strong>{price.price}</strong>
              <ArrowUpRight size={17} />
            </div>
          ))}
        </div>

        <p className="price-note">
          Starting estimates only. Final quotations depend on project scope,
          integrations and requirements.
        </p>

        <ArrowLink href="/pricing">View pricing guide</ArrowLink>
      </div>
    </section>
  )
}

function HomeInsights() {
  return (
    <section className="insights-section section-pad">
      <div className="container insights-wrap">
        <SectionLabel number="06">INSIGHTS</SectionLabel>

        <div>
          <div className="section-head">
            <div>
              <h2>
                Thinking about
                <br />
                what&apos;s next.
              </h2>
              <p>
                Ideas and perspectives on engineering, digital transformation and
                business technology.
              </p>
            </div>
          </div>

          <div className="empty-insights">
            <span className="mono">THE JOURNAL IS TAKING SHAPE</span>
            <p>New perspectives are on the way. Check back soon.</p>
            <ArrowLink href="/insights">Explore insights</ArrowLink>
          </div>
        </div>
      </div>
    </section>
  )
}

// ===========================================================================
// Interior page shell
// ===========================================================================

const interiorTitles: Record<string, string> = {
  about: 'Technology is our craft. Progress is our purpose.',
  services: 'From ambition to implementation.',
  approach: 'Good engineering starts with understanding.',
  work: 'Ideas into impact.',
  pricing: 'Solutions for every stage of growth.',
  contact: 'Let’s start a conversation.',
  'start-a-project': 'Tell us what you’re building.',
  insights: 'Perspectives on what’s next.',
  careers: 'Build what comes next.',
  privacy: 'Privacy policy',
  terms: 'Terms of use',
  cookies: 'Cookie policy',
  accessibility: 'Accessibility statement',
}

const interiorDescriptions: Record<string, string> = {
  about:
    'Reel Span Digital Limited partners with businesses, startups, institutions and organisations to transform complex challenges into practical, scalable digital solutions.',
  services:
    'A connected set of capabilities to take your organisation from ambition to implementation.',
  approach:
    'A clear, collaborative process that brings the right people and decisions together at every stage.',
  work: 'Digital experiences created with our clients. Every project begins with understanding the organisation and the people it serves.',
  pricing:
    'Thoughtful starting points for websites and digital solutions. Final pricing follows a conversation about your scope and requirements.',
  contact:
    'For general enquiries, service questions or a conversation about a possible collaboration, reach our team directly.',
  'start-a-project':
    'A few details help us understand your organisation, what you need and how we can help.',
  insights:
    'Notes and perspectives on software engineering, digital transformation and business technology.',
}

type Crumb = { name: string; href?: string }

export function InteriorPage({ slug }: { slug: string[] }) {
  const path = slug.join('/')

  const service = path.startsWith('services/')
    ? services.find((s) => s.slug === slug[1])
    : undefined

  const project = path.startsWith('work/')
    ? projects.find((p) => p.slug === slug[1])
    : undefined

  const title =
    service?.title ??
    project?.name ??
    interiorTitles[path] ??
    interiorTitles[path.split('/')[0]] ??
    'Engineering digital possibilities.'

  const label = service
    ? `SERVICE / ${service.number}`
    : project
      ? `SELECTED WORK / ${project.category}`
      : path.toUpperCase().replaceAll('/', ' / ')

  const breadcrumbs = buildBreadcrumbs({ path, service, project, title })
  const breadcrumbSchema = buildBreadcrumbSchema(breadcrumbs, path)

  const description =
    service?.detail ??
    project?.description ??
    interiorDescriptions[path] ??
    'We design, build and maintain practical digital solutions that help ambitious organisations move forward.'

  return (
    <main id="main-content" className="interior-page">
      <div className="container interior-hero">
        <nav className="breadcrumbs" aria-label="Breadcrumb">
          <ol>
            {breadcrumbs.map((crumb, index) => (
              <li key={crumb.name}>
                {crumb.href ? (
                  <Link href={crumb.href}>{crumb.name}</Link>
                ) : (
                  <span aria-current="page">{crumb.name}</span>
                )}
                {index < breadcrumbs.length - 1 && (
                  <span aria-hidden="true">/</span>
                )}
              </li>
            ))}
          </ol>
        </nav>

        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbSchema) }}
        />

        <p className="eyebrow">
          <span className="eyebrow-dot" />
          {label}
        </p>

        <h1 className="font-serif">{title}</h1>

        <p className="interior-lead">{description}</p>

        {project && (
          <a
            className="button button-outline"
            href={project.url}
            target="_blank"
            rel="noreferrer"
          >
            Visit project website <MoveUpRight size={16} />
          </a>
        )}
      </div>

      <InteriorBody path={path} slug={slug} service={service} project={project} />
    </main>
  )
}

function buildBreadcrumbs({
  path,
  service,
  project,
  title,
}: {
  path: string
  service?: (typeof services)[number]
  project?: (typeof projects)[number]
  title: string
}): Crumb[] {
  const crumbs: Crumb[] = [{ name: 'Home', href: '/' }]

  if (service) crumbs.push({ name: 'Services', href: '/services' })
  else if (project) crumbs.push({ name: 'Selected work', href: '/work' })

  crumbs.push({ name: service?.title ?? project?.name ?? title })
  return crumbs
}

function buildBreadcrumbSchema(crumbs: Crumb[], path: string) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: crumbs.map((crumb, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: crumb.name,
      item: company.domain + (crumb.href ?? `/${path}`),
    })),
  }
}

function InteriorBody({
  path,
  slug,
  service,
  project,
}: {
  path: string
  slug: string[]
  service?: (typeof services)[number]
  project?: (typeof projects)[number]
}) {
  if (service) return <ServiceContent service={service} />
  if (project) return <ProjectContent project={project} />

  switch (path) {
    case 'pricing':
      return <PricingContent />
    case 'start-a-project':
      return <ProjectForm />
    case 'contact':
      return <ContactContent />
    case 'insights':
      return <InsightsContent />
    case 'careers':
      return (
        <SimpleContent
          heading="Opportunities are on the horizon."
          text="There are no open positions at the moment. We are always interested in hearing from people who care about thoughtful technology and purposeful engineering."
        />
      )
    case 'approach':
      return <ApproachContent />
    case 'services':
      return <ServicesContent />
    case 'work':
      return <WorkContent />
    case 'about':
      return <AboutContent />
  }

  if (path.startsWith('insights/')) return <ArticleContent slug={slug[1]} />

  return <LegalContent path={path} />
}

// ===========================================================================
// Interior content components
// ===========================================================================

function ServicesContent() {
  return (
    <div className="container content-section">
      <div className="service-list">
        {services.map((service) => (
          <Link
            href={`/services/${service.slug}`}
            className="service-row"
            key={service.slug}
          >
            <span className="mono service-number">{service.number}</span>
            <h3>{service.title}</h3>
            <p>{service.short}</p>
            <ArrowUpRight className="service-arrow" size={19} />
          </Link>
        ))}
      </div>

      <CtaSection />
    </div>
  )
}

function ServiceContent({ service }: { service: (typeof services)[number] }) {
  return (
    <div className="container content-section">
      <div className="detail-grid">
        <div>
          <SectionLabel number="01">OVERVIEW</SectionLabel>
          <h2>Technology that moves your work forward.</h2>
        </div>

        <div>
          <p className="detail-copy">
            {service.detail} We work with you to understand the context, define
            the right approach and deliver something useful, reliable and ready
            to evolve.
          </p>

          <h3 className="detail-subhead">Challenges we help address</h3>
          <ul className="capability-bullets">
            {service.problems.map((problem) => (
              <li key={problem}>
                {problem}
                <ArrowUpRight size={15} />
              </li>
            ))}
          </ul>

          <h3 className="detail-subhead">What an engagement may include</h3>
          <ul className="capability-bullets">
            {service.deliverables.map((deliverable) => (
              <li key={deliverable}>
                {deliverable}
                <ArrowUpRight size={15} />
              </li>
            ))}
          </ul>

          <h3 className="detail-subhead">How we deliver</h3>
          <p className="body-copy">
            We start with discovery and clear scope, move through design and
            engineering in close collaboration, and finish with a considered
            handover and support options. Scope and deliverables are confirmed
            with you before work begins.
          </p>

          <p className="mono tech-note">
            TECHNOLOGY IS SELECTED FOR EACH PROJECT · REACT · NEXT.JS ·
            TYPESCRIPT · PYTHON · CLOUD PLATFORMS
          </p>

          <Link className="button button-blue" href="/start-a-project">
            Request a quotation <ArrowUpRight size={16} />
          </Link>
        </div>
      </div>

      <div className="faq-block service-faq">
        <SectionLabel number="02">SERVICE QUESTIONS</SectionLabel>

        <details>
          <summary>What does a typical engagement include?</summary>
          <p>
            Scope depends on your goals. We confirm the proposed work,
            deliverables and responsibilities together before the engagement
            begins.
          </p>
        </details>

        <details>
          <summary>How long does this work take?</summary>
          <p>
            Timing varies with complexity, content, integrations and review
            cycles. We agree on a realistic plan during discovery.
          </p>
        </details>

        <details>
          <summary>How is pricing determined?</summary>
          <p>
            We quote to the agreed scope. Website and software starting
            estimates are on our pricing page; other services are scoped
            individually.
          </p>
        </details>
      </div>

      <div className="related-services">
        <SectionLabel number="03">RELATED CAPABILITIES</SectionLabel>
        {services
          .filter((s) => s.slug !== service.slug)
          .slice(0, 3)
          .map((s) => (
            <ArrowLink href={`/services/${s.slug}`} key={s.slug}>
              {s.title}
            </ArrowLink>
          ))}
      </div>

      <CtaSection />
    </div>
  )
}

function WorkContent() {
  return (
    <div className="container content-section">
      <p className="body-copy">
        A selection of digital experiences we&apos;ve helped bring to life.
        Project information shown here is limited to confirmed details.
      </p>

      <div className="work-list">
        {projects.map((project, index) => (
          <Link
            className="work-row"
            href={`/work/${project.slug}`}
            key={project.slug}
          >
            <span className="mono">0{index + 1}</span>
            <div>
              <span className="mono">{project.category}</span>
              <h2>{project.name}</h2>
            </div>
            <ArrowUpRight size={20} />
          </Link>
        ))}
      </div>

      <CtaSection />
    </div>
  )
}

function ProjectContent({
  project,
}: {
  project: (typeof projects)[number]
}) {
  return (
    <div className="container content-section">
      <div className="case-visual">
        <div className="browser-frame">
          <div className="browser-top">
            <div className="browser-dots">
              <i />
              <i />
              <i />
            </div>
            <span>{project.name}</span>
            <ArrowUpRight size={14} />
          </div>

          <div className="case-preview">
            <span className="mono">
              PROJECT / {project.category.toUpperCase()}
            </span>
            <h2>{project.name}</h2>
            <p>Approved project screenshot to be added</p>
          </div>
        </div>
      </div>

      <div className="detail-grid case-details">
        <div>
          <SectionLabel number="01">PROJECT OVERVIEW</SectionLabel>
          <h2>Designed around the organisation.</h2>
        </div>

        <div>
          <p className="detail-copy">
            {project.description} The project scope, challenge, approach,
            deliverables and outcomes are awaiting verified case study content.
          </p>

          <p className="mono tech-note">
            CASE STUDY DETAILS: AWAITING CLIENT-VERIFIED CONTENT
          </p>

          <a
            className="text-link"
            href={project.url}
            target="_blank"
            rel="noreferrer"
          >
            Visit the live website <ArrowUpRight size={16} />
          </a>
        </div>
      </div>

      <CtaSection />
    </div>
  )
}

const VALUES = [
  'Innovation',
  'Integrity',
  'Engineering Excellence',
  'Client Commitment',
  'Continuous Improvement',
  'Purposeful Technology',
]

function AboutContent() {
  return (
    <div className="container content-section">
      <div className="detail-grid">
        <div>
          <SectionLabel number="01">OUR PURPOSE</SectionLabel>
          <h2>Technology should make progress possible.</h2>
        </div>

        <div>
          <p className="detail-copy">
            Reel Span Digital Limited partners with businesses, startups,
            institutions and organisations to transform complex challenges into
            practical, scalable digital solutions.
          </p>

          <div className="mission-grid">
            <div>
              <span className="mono">MISSION</span>
              <p>
                To design, engineer and deliver reliable digital solutions that
                empower organisations to operate efficiently, innovate
                confidently and achieve sustainable growth.
              </p>
            </div>

            <div>
              <span className="mono">VISION</span>
              <p>
                To become a trusted African technology company recognised for
                engineering impactful digital solutions that meet global
                standards.
              </p>
            </div>
          </div>
        </div>
      </div>

      <div className="values-block">
        <SectionLabel number="02">WHAT GUIDES US</SectionLabel>
        <div>
          {VALUES.map((value, index) => (
            <span key={value}>
              <i className="mono">0{index + 1}</i>
              {value}
            </span>
          ))}
        </div>
      </div>

      <div className="detail-grid">
        <div>
          <SectionLabel number="03">OUR PHILOSOPHY</SectionLabel>
          <h2>Thoughtful by design. Reliable by engineering.</h2>
        </div>

        <div>
          <p className="detail-copy">
            We believe good technology begins with listening. It should be
            shaped around people and real needs, built with care, and supported
            for the long term.
          </p>

          <p className="body-copy">
            From software and websites to intelligent automation and
            infrastructure, we bring the right mix of design, engineering and
            guidance to each engagement.
          </p>

          <h3 className="detail-subhead">Industries we serve</h3>
          <p className="body-copy">
            Businesses, startups, institutions and organisations across Uganda,
            East Africa and international markets.
          </p>
        </div>
      </div>

      <CtaSection />
    </div>
  )
}

function ApproachContent() {
  return (
    <div className="container content-section">
      <div className="process-list expanded-process">
        {process.map(([title, description], index) => (
          <div className="process-item" key={title}>
            <span className="mono">0{index + 1}</span>
            <div>
              <h3>{title}</h3>
              <p>{description}</p>
              <p className="body-copy">
                We work transparently with your team, confirm the decisions that
                matter and keep each phase connected to the outcome you need.
              </p>
            </div>
            <ArrowDownRight size={17} />
          </div>
        ))}
      </div>

      <CtaSection />
    </div>
  )
}

function PricingContent() {
  return (
    <div className="container content-section">
      <div className="pricing-detail">
        {prices.map((price, index) => (
          <article className="pricing-detail-row" key={price.name}>
            <div>
              <span className="mono">0{index + 1} / WEBSITE &amp; SOFTWARE</span>
              <h2>{price.name}</h2>
              <p>{price.note}</p>
            </div>

            <div>
              <strong>{price.price}</strong>
              {price.features.map((feature) => (
                <span className="feature-line" key={feature}>
                  {feature}
                </span>
              ))}
            </div>
          </article>
        ))}
      </div>

      <p className="price-note">
        All prices are indicative starting estimates and subject to project
        scope and formal quotation. Domain renewals, hosting renewals,
        third-party subscriptions and other recurring costs may apply after any
        included period. E-commerce, AI automation, branding, cloud
        infrastructure and consulting are quoted individually.
      </p>

      <div className="faq-block">
        <SectionLabel number="02">PRICING QUESTIONS</SectionLabel>

        <details>
          <summary>What affects the final project cost?</summary>
          <p>
            Scope, content, integrations, complexity and delivery requirements
            are assessed before a formal quotation.
          </p>
        </details>

        <details>
          <summary>Are there recurring costs?</summary>
          <p>
            Hosting, domains and third-party services may renew after any
            included period. We clarify applicable recurring costs in the
            project quotation.
          </p>
        </details>

        <details>
          <summary>How do I get a tailored estimate?</summary>
          <p>
            Share a short project brief through our project enquiry form and we
            can arrange a conversation.
          </p>
        </details>
      </div>

      <Link className="button button-blue" href="/start-a-project">
        Discuss your project <ArrowUpRight size={16} />
      </Link>
    </div>
  )
}

function InsightsContent() {
  return (
    <div className="container content-section">
      <div className="empty-state">
        <span className="mono">EDITORIAL / 00 ENTRIES</span>
        <h2>We&apos;re preparing our first perspectives.</h2>
        <p>
          There are no published articles yet. When new insights are ready, they
          will appear here.
        </p>
        <Link className="text-link" href="/contact">
          Suggest a topic <ArrowUpRight size={16} />
        </Link>
      </div>
    </div>
  )
}

function ArticleContent({ slug }: { slug: string }) {
  return (
    <div className="container content-section">
      <div className="empty-state">
        <span className="mono">ARTICLE / {slug}</span>
        <h2>This article is not published.</h2>
        <p>The requested insight is not currently available.</p>
        <ArrowLink href="/insights">Back to insights</ArrowLink>
      </div>
    </div>
  )
}

function SimpleContent({ heading, text }: { heading: string; text: string }) {
  return (
    <div className="container content-section">
      <div className="empty-state">
        <span className="mono">CAREERS / UGANDA · WORLDWIDE</span>
        <h2>{heading}</h2>
        <p>{text}</p>
        <a
          className="text-link"
          href={`mailto:${company.email}?subject=Careers%20at%20Reel%20Span%20Digital`}
        >
          Introduce yourself <ArrowUpRight size={16} />
        </a>
      </div>
    </div>
  )
}

const LEGAL_TITLES: Record<string, string> = {
  privacy: 'Privacy policy',
  terms: 'Terms of use',
  cookies: 'Cookie policy',
  accessibility: 'Accessibility statement',
}

function LegalContent({ path }: { path: string }) {
  const title = LEGAL_TITLES[path] ?? 'Accessibility statement'

  return (
    <div className="container content-section">
      <div className="legal-draft">
        <span className="draft-tag">DRAFT — REQUIRES COMPANY REVIEW</span>
        <h2>{title}</h2>
        <p>
          This page is draft content and requires review by Reel Span Digital
          Limited before publication. It is not legal advice and does not make
          claims about specific data processing practices, regulatory
          compliance or contractual commitments.
        </p>
        <p>
          For questions regarding this draft, contact{' '}
          <a href={`mailto:${company.email}`}>{company.email}</a>.
        </p>
      </div>
    </div>
  )
}