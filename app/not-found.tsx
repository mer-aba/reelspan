import Link from 'next/link'
import { ArrowUpRight } from 'lucide-react'

export default function NotFound() {
  return (
    <main id="main-content" className="interior-page">
      <section className="container content-section not-found-content">
        <p className="eyebrow"><span className="eyebrow-dot" />PAGE NOT FOUND</p>
        <h1>That page isn&apos;t here.</h1>
        <p className="body-copy">The link may have changed, or the page may no longer be available.</p>
        <Link className="button button-blue" href="/">Back to the homepage <ArrowUpRight size={16} /></Link>
      </section>
    </main>
  )
}
