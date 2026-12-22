'use client'

import { useEffect, useState, type FormEvent } from 'react'
import Link from 'next/link'
import {
  applyActionCode,
  checkActionCode,
  confirmPasswordReset,
  verifyPasswordResetCode,
} from 'firebase/auth'
import { ArrowRight, CheckCircle2, CircleAlert, LoaderCircle, ShieldCheck } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { getFirebaseAuth } from '@/lib/firebase/client'
import styles from './admin-pages.module.css'

type ActionMode = 'verifyEmail' | 'resetPassword' | 'recoverEmail' | 'verifyAndChangeEmail'

type Props = {
  mode?: string
  oobCode?: string
  continueUrl?: string
}

const actionCopy: Record<ActionMode, { title: string; description: string; button: string }> = {
  verifyEmail: {
    title: 'Verify your email address',
    description: 'Confirm that this company email address belongs to you. This one-time link can only be used once.',
    button: 'Confirm email address',
  },
  resetPassword: {
    title: 'Choose a new password',
    description: 'Set a new password for your Reel Span account. Choose a strong password you do not use elsewhere.',
    button: 'Update password',
  },
  recoverEmail: {
    title: 'Review an email address change',
    description: 'This link can restore the previous email address if the change was not authorised by you.',
    button: 'Restore previous email',
  },
  verifyAndChangeEmail: {
    title: 'Confirm your new email address',
    description: 'Confirm the new address requested for your Reel Span account.',
    button: 'Confirm email change',
  },
}

function friendlyError(error: unknown) {
  const code = error instanceof Error && 'code' in error ? String(error.code) : ''
  if (code === 'auth/expired-action-code') return 'This link has expired. Return to sign in and request a fresh email.'
  if (code === 'auth/invalid-action-code') return 'This link is invalid or has already been used. Request a new link if you still need to complete this action.'
  if (code === 'auth/weak-password') return 'That password is too easy to guess. Choose a stronger password and try again.'
  if (code === 'auth/network-request-failed') return 'A network error interrupted the request. Check your connection and try again.'
  return error instanceof Error ? error.message : 'We could not complete this request. Please try again.'
}

export function AdminAccountActionForm({ mode, oobCode, continueUrl }: Props) {
  const validMode = mode && Object.prototype.hasOwnProperty.call(actionCopy, mode) ? mode as ActionMode : undefined
  const [busy, setBusy] = useState(false)
  const [checking, setChecking] = useState(true)
  const [valid, setValid] = useState(false)
  const [accountEmail, setAccountEmail] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [error, setError] = useState('')
  const [complete, setComplete] = useState(false)

  useEffect(() => {
    let active = true
    async function validateAction() {
      if (!validMode || !oobCode) {
        if (active) {
          setError('This link is incomplete or does not contain a supported account action.')
          setChecking(false)
        }
        return
      }
      try {
        const auth = getFirebaseAuth()
        if (validMode === 'resetPassword') {
          const email = await verifyPasswordResetCode(auth, oobCode)
          if (active) setAccountEmail(email)
        } else {
          const info = await checkActionCode(auth, oobCode)
          const expectedOperation = {
            verifyEmail: 'VERIFY_EMAIL',
            recoverEmail: 'RECOVER_EMAIL',
            verifyAndChangeEmail: 'VERIFY_AND_CHANGE_EMAIL',
          }[validMode]
          if (info.operation !== expectedOperation) {
            throw new Error('This link does not match the requested account action.')
          }
          if (active) setAccountEmail(info.data.email ?? '')
        }
        if (active) setValid(true)
      } catch (cause) {
        if (active) setError(friendlyError(cause))
      } finally {
        if (active) setChecking(false)
      }
    }
    void validateAction()
    return () => { active = false }
  }, [validMode, oobCode])

  async function completeAction() {
    if (!validMode || !oobCode || !valid) return
    setBusy(true)
    setError('')
    try {
      const auth = getFirebaseAuth()
      if (validMode === 'resetPassword') {
        if (newPassword !== confirmPassword) throw new Error('The passwords do not match.')
        if (newPassword.length < 8) throw new Error('Use a password with at least 8 characters.')
        await confirmPasswordReset(auth, oobCode, newPassword)
      } else {
        await applyActionCode(auth, oobCode)
      }
      setComplete(true)
    } catch (cause) {
      setError(friendlyError(cause))
    } finally {
      setBusy(false)
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    void completeAction()
  }

  const title = validMode ? actionCopy[validMode] : undefined

  return (
    <div className={styles.signInLayout}>
      <div className={styles.signInIntro}>
        <p className={`${styles.eyebrow} font-mono`}>REEL SPAN DIGITAL / ACCOUNT SECURITY</p>
        <h1 className={`${styles.signInTitle} font-serif`}>Your access. Your identity. Protected.</h1>
        <p>Use this secure page to complete an account action requested for your Reel Span team account.</p>
        <div className={styles.signInFootnote}><ShieldCheck aria-hidden="true" /><span>Links are single-use and expire. Reel Span will never ask you to share your password or forward an account action link.</span></div>
      </div>
      <section className={styles.signInCard} aria-labelledby="action-heading">
        <span className={`${styles.eyebrow} font-mono`}>SECURE TEAM ACCESS</span>
        {checking ? (
          <p className={styles.signInStatus}><LoaderCircle aria-hidden="true" />Checking your secure link…</p>
        ) : complete ? (
          <>
            <CheckCircle2 aria-hidden="true" style={{ width: 30, height: 30, color: 'var(--primary)', margin: '12px 0' }} />
            <h2 id="action-heading" className={`${styles.sectionTitle} font-serif`}>{validMode === 'resetPassword' ? 'Password updated' : validMode === 'recoverEmail' ? 'Previous email restored' : validMode === 'verifyAndChangeEmail' ? 'Email address updated' : 'Email verified'}</h2>
            <p className={styles.signInCardIntro}>{accountEmail ? `${accountEmail} — ` : ''}Your account action was completed successfully. You can now return to the Reel Span admin sign-in page.</p>
            <Button type="button" className={styles.signInButton} onClick={() => window.location.assign('/admin/sign-in')}>Continue to sign in <ArrowRight data-icon="inline-end" aria-hidden="true" /></Button>
          </>
        ) : (
          <>
            <h2 id="action-heading" className={`${styles.sectionTitle} font-serif`}>{title?.title ?? 'Account action unavailable'}</h2>
            <p className={styles.signInCardIntro}>{title?.description ?? 'This page only accepts valid Firebase account-action links.'}</p>
            {valid && validMode === 'resetPassword' ? (
              <form className={styles.signInFields} onSubmit={handleSubmit}>
                {accountEmail ? <p className={styles.signInCardIntro}>Password for <strong>{accountEmail}</strong></p> : null}
                <label htmlFor="new-password">New password</label>
                <input id="new-password" type="password" autoComplete="new-password" minLength={8} required value={newPassword} onChange={(event) => setNewPassword(event.target.value)} />
                <label htmlFor="confirm-password">Confirm new password</label>
                <input id="confirm-password" type="password" autoComplete="new-password" minLength={8} required value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} />
                <Button type="submit" className={styles.signInButton} disabled={busy}>{busy ? 'Updating password…' : title?.button}</Button>
              </form>
            ) : valid ? (
              <>
                {accountEmail ? <p className={styles.signInCardIntro}><strong>{accountEmail}</strong></p> : null}
                <Button type="button" className={styles.signInButton} disabled={busy} onClick={() => void completeAction()}>{busy ? 'Processing…' : title?.button}</Button>
              </>
            ) : null}
            {error ? <p className={styles.signInStatus} role="alert" data-error="true"><CircleAlert aria-hidden="true" />{error}</p> : null}
          </>
        )}
        <Link className={styles.textLink} href="/admin/sign-in">Return to admin sign in <ArrowRight aria-hidden="true" /></Link>
        {continueUrl?.startsWith('/') && !continueUrl.startsWith('//') ? <Link className={styles.textLink} href={continueUrl}>Return to your previous page <ArrowRight aria-hidden="true" /></Link> : null}
      </section>
    </div>
  )
}
