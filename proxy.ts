import { NextRequest, NextResponse } from 'next/server'

/**
 * The public website and internal operations workspace share one Next.js
 * deployment. The operations hostname opens the existing protected /admin
 * application at its root URL; all other paths and hosts remain unchanged.
 *
 * Configure OPERATIONS_HOSTNAME=operations.reelspandigital.ltd in the
 * deployment environment. The default keeps local development convenient.
 */
export function proxy(request: NextRequest) {
  const configuredHost = (process.env.OPERATIONS_HOSTNAME || 'operations.reelspandigital.ltd').toLowerCase()
  const hostname = request.nextUrl.hostname.toLowerCase()
  if (hostname !== configuredHost) return NextResponse.next()

  if (request.nextUrl.pathname === '/') {
    const destination = request.nextUrl.clone()
    destination.pathname = '/admin'
    return NextResponse.redirect(destination)
  }

  return NextResponse.next()
}

export const config = {
  matcher: ['/'],
}
