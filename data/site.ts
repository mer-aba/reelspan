export const company = {
  legalName: 'Reel Span Digital Limited',
  name: 'Reel Span Digital',
  shortName: 'RSDL',
  domain: 'https://reelspandigital.ltd',
  tagline: 'Engineering Digital Possibilities.',
  supportTagline: "Built for what’s next.",
  location: 'Uganda & South Sudan',
  markets: 'Uganda, East Africa and international clients',
  email: 'info@reelspandigital.ltd',
  salesEmail: 'sales@reelspandigital.ltd',
  phone: '+256 762 710971',
  phoneDisplay: '+256 762 710971',
  whatsapp: '',
  whatsappDisplay: '',
  description: 'An independent technology company in Uganda designing, building and maintaining software, digital experiences and intelligent technology solutions.',
}

export const services = [
  { number: '01', slug: 'software-engineering', title: 'Software Engineering', short: 'Custom software, business applications, APIs, databases and system integrations.', detail: 'Purpose-built software that fits the way your organisation works—from internal business applications to robust APIs and connected systems.', capabilities: ['Custom business applications', 'API design and development', 'Database solutions', 'System integrations', 'Legacy modernisation'], problems: ['Off-the-shelf tools do not match a core workflow', 'Important systems need to exchange information', 'Manual processes make routine work harder to manage'], deliverables: ['Requirements and technical scope', 'Application or API implementation', 'Integration and testing plan', 'Handover notes and support options'] },
  { number: '02', slug: 'web-development', title: 'Web & Digital Experiences', short: 'Corporate websites, e-commerce platforms, CMS and responsive digital experiences.', detail: 'Thoughtful digital experiences that make your organisation easier to understand, use and trust.', capabilities: ['Corporate websites', 'E-commerce platforms', 'Content management systems', 'UI/UX design', 'Responsive web applications'], problems: ['A digital presence no longer reflects the organisation', 'Visitors struggle to find information or take the next step', 'Teams need a maintainable way to update site content'], deliverables: ['Responsive website or web application', 'Content structure and page templates', 'Enquiry or commerce flows as scoped', 'Launch checklist and handover'] },
  { number: '03', slug: 'ai-automation', title: 'Artificial Intelligence & Automation', short: 'AI assistants, chatbots, intelligent workflows and business process automation.', detail: 'Practical AI and automation designed around real workflows—not technology for its own sake.', capabilities: ['AI assistants and chatbots', 'Workflow automation', 'Document and data processing', 'Process analysis', 'AI integration'], problems: ['Repetitive work consumes time better spent elsewhere', 'Information is difficult to find across existing systems', 'Teams want to evaluate AI against a defined use case'], deliverables: ['Workflow and use-case assessment', 'Automation or assistant prototype', 'Integration and review plan', 'Operational handover and safeguards'] },
  { number: '04', slug: 'cloud-infrastructure', title: 'Cloud & Digital Infrastructure', short: 'Hosting, domains, business email, deployment pipelines and infrastructure management.', detail: 'Reliable foundations for digital operations, from domain and deployment setup to ongoing infrastructure care.', capabilities: ['Cloud hosting and deployment', 'Domain and DNS setup', 'Business email', 'CI/CD pipelines', 'Infrastructure management'], problems: ['A website or application needs a dependable deployment foundation', 'Domain, email and hosting setup needs clearer ownership', 'Release processes are difficult to repeat or monitor'], deliverables: ['Infrastructure and deployment plan', 'Configuration or migration scoped to needs', 'Access and handover documentation', 'Ongoing support options'] },
  { number: '05', slug: 'branding-digital-growth', title: 'Branding & Digital Growth', short: 'Brand identity, search optimisation, digital strategy and online visibility.', detail: 'A considered digital presence that brings clarity to your brand and helps the right people find you.', capabilities: ['Brand identity systems', 'Search engine optimisation', 'Digital strategy', 'Content direction', 'Online visibility'], problems: ['A brand lacks a consistent digital expression', 'A website needs a clearer search and content foundation', 'Digital activity needs a more focused direction'], deliverables: ['Brand or digital presence assessment', 'Agreed identity or growth recommendations', 'Implementation priorities', 'Measurement and next-step guidance'] },
  { number: '06', slug: 'technology-consulting', title: 'Technology Consulting & Support', short: 'Technical advisory, maintenance, system optimisation and ongoing support.', detail: 'Independent technical guidance and dependable support to help you make confident technology decisions.', capabilities: ['Technology advisory', 'Technical audits', 'Maintenance and support', 'Performance optimisation', 'Project recovery'], problems: ['A technology decision needs independent technical input', 'An existing system needs review or improvement', 'A team needs continued maintenance or troubleshooting support'], deliverables: ['Technical review or advisory session', 'Prioritised recommendations', 'Support scope and response expectations', 'Follow-up plan aligned to agreed needs'] },
]

export const projects = [
  { slug: 'cham-ajang-consulting', name: 'Cham Ajang Consulting', category: 'Corporate Website & Digital Experience', url: 'https://www.chamajangconsulting.com', description: 'A corporate website and digital experience for Cham Ajang Consulting.' },
  { slug: 'shalom-congregation-kampala', name: 'Shalom Congregation Kampala', category: 'Institutional Website & Digital Platform', url: 'https://shalomck.org', description: 'An institutional website and digital platform for Shalom Congregation Kampala.' },
  
]

export const technologies = [
  {
    category: 'Frontend',
    items: ['React', 'Next.js', 'TypeScript', 'Tailwind CSS', 'Vue.js', 'Svelte'],
  },
  {
    category: 'Backend & APIs',
    items: ['Node.js', 'Python', 'Django', 'FastAPI', 'Go', 'GraphQL'],
  },
  {
    category: 'Data & storage',
    items: ['PostgreSQL', 'MongoDB', 'Redis', 'Supabase', 'Firebase'],
  },
  {
    category: 'AI & automation',
    items: ['OpenAI', 'Anthropic Claude', 'LangChain', 'n8n'],
  },
  {
    category: 'Cloud & infrastructure',
    items: ['AWS', 'Google Cloud', 'Azure', 'Cloudflare', 'Vercel', 'Docker', 'Kubernetes'],
  },
  {
    category: 'Tooling',
    items: ['Git', 'GitHub', 'GitHub Actions', 'Figma', 'Sentry'],
  },
] as const

export const process = [
  ['Discover', "Understand your challenges, objectives and requirements."],
  ['Strategise', 'Define the scope, technical approach and project roadmap.'],
  ['Design', 'Create intuitive, purposeful digital experiences.'],
  ['Engineer', 'Build, integrate and rigorously test the solution.'],
  ['Deliver & Evolve', 'Deploy, hand over, maintain and continuously improve.'],
] as const

export const nav = [
  { label: 'Company', href: '/about', children: [{ label: 'About us', href: '/about', description: 'The company and what guides us.' }, { label: 'Careers', href: '/careers', description: 'Opportunities at Reel Span Digital.' }] },
  { label: 'Services', href: '/services', children: services.map((s) => ({ label: s.title, href: `/services/${s.slug}`, description: s.short })) },
  { label: 'Work', href: '/work' },
  { label: 'Insights', href: '/insights' },
  { label: 'Pricing', href: '/pricing' },
  { label: 'Contact', href: '/contact' },
]
export const prices = [
  { name: 'Starter Website', price: 'UGX 950,000', note: 'A clear, considered starting point for your online presence.', features: ['Up to five pages', 'Responsive design', 'Domain and one year of hosting', 'SSL certificate', 'WhatsApp contact integration', 'Two revision rounds'] },
  { name: 'Business Pro Website', price: 'UGX 2,350,000', note: 'More room to tell your story and support your operations.', features: ['Approximately 8–12 pages', 'Content management capabilities', 'Domain and hosting', 'SSL certificate', 'Enquiry form and maps', 'Analytics and basic SEO', 'One month maintenance', 'One hour of training'] },
  { name: 'Custom Software', price: 'Request a quotation', note: 'Scoped around your workflows, integrations and requirements.', features: ['Discovery and scoping', 'Architecture proposal', 'Milestone-based delivery', 'Tailored support options'] },
]
export const projectServices = services.map(({ title }) => title)
