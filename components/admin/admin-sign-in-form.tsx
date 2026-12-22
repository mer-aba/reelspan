'use client'

import { useState, type FormEvent } from 'react'
import Link from 'next/link'
import { signInWithEmailAndPassword, sendPasswordResetEmail, sendEmailVerification, signOut } from 'firebase/auth'
import { ArrowRight, ShieldCheck } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { getFirebaseAuth } from '@/lib/firebase/client'
import styles from './admin-pages.module.css'

export function AdminSignInForm() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [isError, setIsError] = useState(false)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setBusy(true)
    setMessage('')
    setIsError(false)
    try {
      const credential = await signInWithEmailAndPassword(getFirebaseAuth(), email.trim(), password)
      const idToken = await credential.user.getIdToken(true)
      const response = await fetch('/api/admin/session', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ idToken }) })
      const result = await response.json() as { error?: string }
      if (!response.ok) throw new Error(result.error || 'Unable to sign in.')
      await signOut(getFirebaseAuth())
      window.location.assign('/admin')
    } catch (error) {
      try { await signOut(getFirebaseAuth()) } catch { /* no active Firebase session to clear */ }
      setIsError(true)
      setMessage(error instanceof Error ? error.message : 'Sign-in failed. Please try again.')
      setBusy(false)
    }
  }

  async function handleVerificationEmail() {
    if (!email.trim() || !password) {
      setIsError(true)
      setMessage('Enter your email and password to request a verification email.')
      return
    }
    setBusy(true)
    setMessage('')
    try {
      const credential = await signInWithEmailAndPassword(getFirebaseAuth(), email.trim(), password)
      if (credential.user.emailVerified) {
        setIsError(false)
        setMessage('This email address is already verified. You can sign in.')
      } else {
        await sendEmailVerification(credential.user, {
          url: `${window.location.origin}/admin/sign-in?verified=1`,
          handleCodeInApp: false,
        })
        setIsError(false)
        setMessage('A Reel Span verification email has been sent. Open it and follow the verification steps, then return here to sign in.')
      }
      await signOut(getFirebaseAuth())
    } catch {
      try { await signOut(getFirebaseAuth()) } catch { /* no active session to clear */ }
      setIsError(true)
      setMessage('We could not send a verification email. Check your credentials and try again.')
    } finally {
      setBusy(false)
    }
  }

  async function handleReset() {
    if (!email.trim()) {
      setIsError(true)
      setMessage('Enter your account email first, then request a password reset.')
      return
    }
    try {
      await sendPasswordResetEmail(getFirebaseAuth(), email.trim(), {
        url: `${window.location.origin}/admin/sign-in?passwordReset=1`,
        handleCodeInApp: false,
      })
      setIsError(false)
      setMessage('If the account exists, Firebase will send a password-reset email.')
    } catch {
      setIsError(false)
      setMessage('If the account exists, Firebase will send a password-reset email.')
    }
  }

  return (
    <div className={styles.signInLayout}>
      <div className={styles.signInIntro}>
        <p className={`${styles.eyebrow} font-mono`}>REEL SPAN DIGITAL / TEAM ACCESS</p>
        <h1 className={`${styles.signInTitle} font-serif`}>A secure workspace for the work behind the work.</h1>
        <p>Sign in with the account issued to you by an authorised Reel Span administrator.</p>
        <div className={styles.signInFootnote}><ShieldCheck aria-hidden="true" /><span>Team accounts only. There is no public registration or self-service role assignment.</span></div>
      </div>
      <section className={styles.signInCard} aria-labelledby="sign-in-heading">
        <span className={`${styles.eyebrow} font-mono`}>ADMINISTRATOR & TEAM</span>
        <h2 id="sign-in-heading" className={`${styles.sectionTitle} font-serif`}>Sign in</h2>
        <p className={styles.signInCardIntro}>Use your verified Reel Span team email address.</p>
        <form className={styles.signInFields} onSubmit={handleSubmit}>
          <label htmlFor="admin-email">Email address</label>
          <input id="admin-email" type="email" autoComplete="username" required value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@reelspandigital.ltd" />
          <label htmlFor="admin-password">Password</label>
          <input id="admin-password" type="password" autoComplete="current-password" required minLength={6} value={password} onChange={(event) => setPassword(event.target.value)} placeholder="Enter your password" />
          <Button type="submit" disabled={busy} className={styles.signInButton}>{busy ? 'Signing in…' : 'Sign in securely'}</Button>
        </form>
        <div className={styles.signInHelp}><button type="button" className={styles.textLink} onClick={handleVerificationEmail} disabled={busy}>Send verification email</button><button type="button" className={styles.textLink} onClick={handleReset} disabled={busy}>Forgot password?</button></div>
        {message && <p className={styles.signInStatus} role="status" aria-live="polite" data-error={isError}>{message}</p>}
        <Link className={styles.textLink} href="/">Return to Reel Span Digital <ArrowRight aria-hidden="true" /></Link>
      </section>
    </div>
  )
}
