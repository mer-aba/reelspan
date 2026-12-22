import Link from 'next/link'
import { ArrowRight, ShieldAlert, ShieldCheck } from 'lucide-react'
import { Button } from '@/components/ui/button'
import styles from '@/components/admin/admin-pages.module.css'

export default function AdminMfaNotificationPage() {
  return (
    <div className={styles.signInLayout}>
      <div className={styles.signInIntro}>
        <p className={`${styles.eyebrow} font-mono`}>REEL SPAN DIGITAL / ACCOUNT SECURITY</p>
        <h1 className={`${styles.signInTitle} font-serif`}>An extra layer of protection for your account.</h1>
        <p>Multi-factor authentication adds another proof of identity when someone signs in. This page explains what to do if you receive an enrolment notification.</p>
        <div className={styles.signInFootnote}><ShieldCheck aria-hidden="true" /><span>Keep your recovery methods current and never approve a sign-in request you did not initiate.</span></div>
      </div>
      <section className={styles.signInCard} aria-labelledby="mfa-heading">
        <span className={`${styles.eyebrow} font-mono`}>SECURITY NOTIFICATION</span>
        <ShieldAlert aria-hidden="true" style={{ width: 30, height: 30, color: 'var(--primary)', margin: '12px 0' }} />
        <h2 id="mfa-heading" className={`${styles.sectionTitle} font-serif`}>Did you add a sign-in factor?</h2>
        <p className={styles.signInCardIntro}>If you recently enrolled an authenticator or another second factor, no action is needed. If you did not make this change, treat the notification as a possible account compromise.</p>
        <ul>
          <li>Do not approve unexpected sign-in prompts.</li>
          <li>Sign in through the official Reel Span admin page and review your account security.</li>
          <li>Change your password and contact the account owner or administrator immediately.</li>
        </ul>
        <Button type="button" className={styles.signInButton} onClick={() => window.location.assign('/admin/sign-in')}>Go to admin sign in <ArrowRight data-icon="inline-end" aria-hidden="true" /></Button>
        <p className={styles.signInCardIntro}>This is an informational security page. Firebase's built-in MFA enrolment notification is an alert, not an action-code link.</p>
      </section>
    </div>
  )
}
