import { NextRequest, NextResponse } from 'next/server'
import { getFirebaseAdminAuth } from '@/lib/firebase/admin'
import { ADMIN_EMAIL_DOMAIN, ADMIN_SESSION_COOKIE, ADMIN_SESSION_MAX_AGE } from '@/lib/admin/auth'

export const runtime = 'nodejs'
function sameOrigin(request: NextRequest) {
  const origin = request.headers.get('origin')
  return !!origin && origin === request.nextUrl.origin
}

export async function POST(request: NextRequest) {
  if (!process.env.FIREBASE_SERVICE_ACCOUNT_JSON) return NextResponse.json({ error: 'Admin authentication is not configured on the server.' }, { status: 503, headers: { 'Cache-Control': 'no-store' } })
  if (!sameOrigin(request)) return NextResponse.json({ error: 'Invalid request origin.' }, { status: 403, headers: { 'Cache-Control': 'no-store' } })
  try {
    const body = await request.json() as { idToken?: unknown }
    if (typeof body.idToken !== 'string' || body.idToken.length < 20) return NextResponse.json({ error: 'A valid sign-in token is required.' }, { status: 400, headers: { 'Cache-Control': 'no-store' } })
    const auth = getFirebaseAdminAuth()
    const decoded = await auth.verifyIdToken(body.idToken, true)
    const allowed = ['owner', 'administrator', 'sales', 'enquiries', 'project_manager', 'content_editor', 'finance']
    if (!decoded.email?.toLowerCase().endsWith(ADMIN_EMAIL_DOMAIN) || decoded.active !== true || typeof decoded.role !== 'string' || !allowed.includes(decoded.role)) return NextResponse.json({ error: 'This account is not authorised for the admin workspace.' }, { status: 403, headers: { 'Cache-Control': 'no-store' } })
    if (!decoded.email_verified) return NextResponse.json({ error: 'Verify your email address before signing in.' }, { status: 403, headers: { 'Cache-Control': 'no-store' } })
    const cookie = await auth.createSessionCookie(body.idToken, { expiresIn: ADMIN_SESSION_MAX_AGE * 1000 })
    const response = NextResponse.json({ ok: true }, { headers: { 'Cache-Control': 'no-store' } })
    response.cookies.set(ADMIN_SESSION_COOKIE, cookie, { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'strict', path: '/', maxAge: ADMIN_SESSION_MAX_AGE })
    return response
  } catch {
    return NextResponse.json({ error: 'Sign-in could not be completed. Check your credentials and try again.' }, { status: 401, headers: { 'Cache-Control': 'no-store' } })
  }
}

export async function DELETE(request: NextRequest) {
  if (!sameOrigin(request)) return NextResponse.json({ error: 'Invalid request origin.' }, { status: 403 })
  const response = NextResponse.json({ ok: true })
  response.cookies.set(ADMIN_SESSION_COOKIE, '', { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'strict', path: '/', maxAge: 0 })
  return response
}
