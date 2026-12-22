'use client'

import { useState } from 'react'
import Link from 'next/link'
import { applyActionCode, checkActionCode } from 'firebase/auth'
import { ArrowRight, CheckCircle2, CircleAlert, ShieldCheck } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { getFirebaseAuth } from '@/lib/firebase/client'
import styles from './admin-pages.module.css'

type Props = { mode?: string; oobCode?: string }

export function AdminVerifyEmailForm({ mode, oobCode }: Props) {
  const [busy, setBusy] = useState(false)
  const [verified, setVerified] = useState(false)
  const [email, setEmail] = useState('')
  const [error, setError] = useState('')

  async function verifyAddress() {
    if (mode !== 'verifyEmail' || !oobCode) {
      setError('This verification link is incomplete. Request a new verification email from the sign-in page.')
      return
    }

    setBusy(true)
    setError('')
    try {
      const auth = getFirebaseAuth()
      const action = await checkActionCode(auth, oobCode)
      if (action.operation !== 'VERIFY_EMAIL') {
        throw new Error('This link is not an email-verification link.')
      }
      await applyActionCode(auth, oobCode)
      setEmail(action.data.email ?? '')
      setVerified(true)
    } catch (cause) {
      const code = cause instanceof Error && 'code' in cause ? String(cause.code) : ''
      if (code === 'auth/expired-action-code') {
        setError('This verification link has expired. Return to sign in and request a new one.')
      } else if (code === 'auth/invalid-action-code') {
        setError('This verification link is invalid or has already been used. Try signing in, or request a new link.')
      } else if (cause instanceof Error) {
        setError(cause.message)
      } else {
        setError('We could not verify this email address. Please request a new link.')
      }
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className={styles.signInLayout}>
      <div className={styles.signInIntro}>
        <p className={`${styles.eyebrow} font-mono`}>REEL SPAN DIGITAL / ACCOUNT SECURITY</p>
        <h1 className={`${styles.signInTitle} font-serif`}>A verified address protects the workspace.</h1>
        <p>Confirm the company email address attached to your Reel Span team account before accessing internal operations.</p>
        <div className={styles.signInFootnote}><ShieldCheck aria-hidden="true" /><span>Verification links are single-use and expire. Never forward an account verification email to another person.</span></div>
      </div>
      <section className={styles.signInCard} aria-labelledby="verify-heading">
        <span className={`${styles.eyebrow} font-mono`}>SECURE TEAM ACCESS</span>
        {verified ? (
          <>
            <CheckCircle2 aria-hidden="true" style={{ width: 30, height: 30, color: 'var(--primary)', margin: '12px 0' }} />
            <h2 id="verify-heading" className={`${styles.sectionTitle} font-serif`}>Email verified</h2>
            <p className={styles.signInCardIntro}>{email ? `${email} is now verified.` : 'Your company email address is now verified.'} You can return to the admin sign-in page.</p>
            <Button type="button" className={styles.signInButton} onClick={() => window.location.assign('/admin/sign-in')}>Continue to sign in <ArrowRight data-icon="inline-end" aria-hidden="true" /></Button>
          </>
        ) : (
          <>
            <h2 id="verify-heading" className={`${styles.sectionTitle} font-serif`}>Confirm your email</h2>
            <p className={styles.signInCardIntro}>Use the button below to securely confirm your email address. This link can only be used once.</p>
            <Button type="button" className={styles.signInButton} disabled={busy || mode !== 'verifyEmail' || !oobCode} onClick={verifyAddress}>{busy ? 'Verifying address…' : 'Verify email address'}</Button>
            {error ? <p className={styles.signInStatus} role="alert" data-error="true"><CircleAlert aria-hidden="true" />{error}</p> : null}
            {mode !== 'verifyEmail' || !oobCode ? <p className={styles.signInStatus} role="status">The verification code is missing. Request a fresh email from the sign-in page.</p> : null}
          </>
        )}
        <Link className={styles.textLink} href="/admin/sign-in">Return to admin sign in <ArrowRight aria-hidden="true" /></Link>
      </section>
    </div>
  )
}
