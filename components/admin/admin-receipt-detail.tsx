'use client'

import { useEffect, useState } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { ArrowLeft, Printer } from 'lucide-react'
import { Button } from '@/components/ui/button'
import styles from './admin-receipt-detail.module.css'

type Payment = { id: string; receiptReference: string; amount: number; currency: string; method: string; transactionReference: string; paidAt: string; notes: string }
type Invoice = { id: string; reference: string; organisation: string; clientReference: string; attentionToName: string; recipientEmail: string; currency: string; total: number; amountPaid: number; balance: number }
const money = (amount: number, currency: string) => new Intl.NumberFormat('en-UG', { style: 'currency', currency, maximumFractionDigits: currency === 'UGX' ? 0 : 2 }).format(amount)

export function AdminReceiptDetail({ invoiceId, paymentId }: { invoiceId: string; paymentId: string }) {
  const [invoice, setInvoice] = useState<Invoice | null>(null)
  const [payment, setPayment] = useState<Payment | null>(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let live = true
    fetch('/api/admin/invoices/' + encodeURIComponent(invoiceId), { cache: 'no-store' })
      .then(async response => {
        const payload = await response.json()
        if (!response.ok) throw new Error(payload.error ?? 'Receipt could not be loaded.')
        const record = (payload.payments ?? []).find((item: Payment) => item.id === paymentId)
        if (!record) throw new Error('Receipt not found.')
        if (live) { setInvoice(payload.invoice); setPayment(record) }
      })
      .catch(cause => { if (live) setError(cause instanceof Error ? cause.message : 'Receipt could not be loaded.') })
      .finally(() => { if (live) setLoading(false) })
    return () => { live = false }
  }, [invoiceId, paymentId])

  if (loading) return <p className={styles.state}>Loading receipt…</p>
  if (!invoice || !payment) return <div className={styles.state}>{error || 'Receipt unavailable'}<Link href={'/admin/invoices/' + encodeURIComponent(invoiceId)}>Back to invoice</Link></div>

  return <div className={styles.page}>
    <div className={styles.actions}><Link href={'/admin/invoices/' + encodeURIComponent(invoiceId)}><ArrowLeft />Back to invoice</Link><Button onClick={() => window.print()}><Printer data-icon="inline-start" />Print / Save PDF</Button></div>
    <article className={styles.paper}>
      <header className={styles.header}>
        <Image src="/logo.png" alt="Reel Span Digital" width={190} height={70} priority className={styles.logo} />
        <div><span>OFFICIAL PAYMENT RECEIPT</span><strong>{payment.receiptReference}</strong><small>Issued {payment.paidAt}</small></div>
      </header>
      <div className={styles.rule} />
      <div className={styles.status}>PAYMENT RECEIVED</div>
      <h1>{money(payment.amount, payment.currency)}</h1>
      <p className={styles.intro}>Payment received from <strong>{invoice.organisation}</strong>.</p>
      <section className={styles.details}>
        <div><span>RECEIVED FROM</span><strong>{invoice.organisation}</strong><small>{invoice.attentionToName || 'Accounts Department'}</small><small>{invoice.recipientEmail}</small><small>Client reference: {invoice.clientReference}</small></div>
        <div><span>PAYMENT DETAILS</span><p>Receipt number <strong>{payment.receiptReference}</strong></p><p>Payment date <strong>{payment.paidAt}</strong></p><p>Method <strong>{payment.method.replaceAll('_', ' ')}</strong></p><p>Invoice <Link href={'/admin/invoices/' + encodeURIComponent(invoice.id)}>{invoice.reference}</Link></p>{payment.transactionReference && <p>Transaction reference <strong>{payment.transactionReference}</strong></p>}</div>
      </section>
      <section className={styles.summary}><div><span>Invoice total</span><strong>{money(invoice.total, invoice.currency)}</strong></div><div><span>Total paid to date</span><strong>{money(invoice.amountPaid, invoice.currency)}</strong></div><div><span>Remaining balance</span><strong>{money(invoice.balance, invoice.currency)}</strong></div></section>
      {payment.notes && <section className={styles.notes}><span>PAYMENT NOTES</span><p>{payment.notes}</p></section>}
      <footer className={styles.footer}><strong>Thank you for your payment.</strong><span>Reel Span Digital Limited · Engineering Digital Possibilities</span><span>reelspandigital.ltd · info@reelspandigital.ltd</span></footer>
    </article>
  </div>
}
