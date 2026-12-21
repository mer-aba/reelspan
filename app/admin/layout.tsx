import type { ReactNode } from 'react'

export const metadata = {
  title: { default: 'Operations | Reel Span Digital', template: '%s | Reel Span Operations' },
  description: 'Reel Span Digital internal operations workspace.',
  robots: { index: false, follow: false },
}

export default function AdminRootLayout({ children }: { children: ReactNode }) {
  return children
}
