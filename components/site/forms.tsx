'use client'

import { FormEvent, useState } from 'react'
import Link from 'next/link'
import { ArrowLeft, ArrowRight, ArrowUpRight, Check, LoaderCircle, Mail } from 'lucide-react'
import { company, projectServices } from '@/data/site'
import { submitEnquiry } from '@/lib/firebase/enquiries'

const steps = ['About you', 'Project requirements', 'Budget & timeline', 'Review']

type ProjectFormState = {
  name: string
  organisation: string
  email: string
  telephone: string
  country: string
  service: string
  description: string
  website: string
  objective: string
  budget: string
  timeline: string
  privacy: boolean
}

const initialProject: ProjectFormState = {
  name: '', organisation: '', email: '', telephone: '', country: '',
  service: '', description: '', website: '', objective: '', budget: '',
  timeline: '', privacy: false,
}

export function ProjectForm() {
  const [step, setStep] = useState(0)
  const [form, setForm] = useState<ProjectFormState>(initialProject)
  const [errors, setErrors] = useState<string[]>([])
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [submissionError, setSubmissionError] = useState('')
  const [reference, setReference] = useState('')

  const update = (key: keyof ProjectFormState, value: string | boolean) => {
    setForm((current) => ({ ...current, [key]: value }))
    setErrors([])
    setSubmissionError('')
  }

  function validate() {
    const missing: string[] = []
    if (step === 0) {
      if (!form.name.trim()) missing.push('Enter your full name.')
      if (!/^\S+@\S+\.\S+$/.test(form.email.trim())) missing.push('Enter a valid email address.')
      if (!form.country.trim()) missing.push('Enter your country.')
    }
    if (step === 1) {
      if (!form.service) missing.push('Choose a service or select the option for help defining your requirements.')
      if (form.description.trim().length < 20) missing.push('Describe your project in at least 20 characters.')
    }
    if (step === 3 && !form.privacy) missing.push('Consent to the privacy notice to continue.')
    setErrors(missing)
    return missing.length === 0
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!validate() || isSubmitting || reference) return

    if (step < 3) {
      setStep((current) => current + 1)
      setErrors([])
      return
    }

    setIsSubmitting(true)
    setSubmissionError('')
    try {
      const savedReference = await submitEnquiry({
        type: 'project',
        name: form.name.trim(),
        organisation: form.organisation.trim(),
        email: form.email.trim(),
        telephone: form.telephone.trim(),
        country: form.country.trim(),
        service: form.service,
        description: form.description.trim(),
        website: form.website.trim(),
        objective: form.objective.trim(),
        budget: form.budget,
        timeline: form.timeline,
        privacyAccepted: true,
      })
      setReference(savedReference)
    } catch (error) {
      console.error('Project enquiry submission failed:', error)
      setSubmissionError(
        'We could not submit your enquiry. Please try again. If the problem continues, contact our team at ' + company.salesEmail + '.',
      )
    } finally {
      setIsSubmitting(false)
    }
  }

  const fieldInvalid = (message: string) => errors.includes(message)
  const input = (
    label: string,
    key: keyof ProjectFormState,
    options: { type?: string; required?: boolean; placeholder?: string } = {},
  ) => (
    <label className="field" key={key}>
      <span>{label}{options.required && <b aria-hidden="true"> *</b>}</span>
      <input
        type={options.type ?? 'text'}
        value={String(form[key])}
        onChange={(event) => update(key, event.target.value)}
        placeholder={options.placeholder}
        autoComplete={key === 'name' ? 'name' : key === 'email' ? 'email' : key === 'telephone' ? 'tel' : undefined}
        required={options.required}
      />
    </label>
  )

  if (reference) {
    return (
      <div className="container content-section form-shell">
        <div className="form-success" role="status" aria-live="polite">
          <span className="form-success-icon"><Check size={24} /></span>
          <span className="mono">PROJECT ENQUIRY RECEIVED</span>
          <h2>Thank you, {form.name.split(' ')[0]}.</h2>
          <p>Your project brief has been securely submitted to Reel Span Digital. Our team will review the requirements and contact you about the next steps and a tailored quotation.</p>
          <div className="form-reference"><span className="mono">ENQUIRY REFERENCE</span><strong>{reference}</strong></div>
          <p className="form-footnote">Keep this reference for future communication. Submission does not constitute acceptance of a project or a final quotation.</p>
          <Link className="button button-outline" href="/">Return to homepage <ArrowUpRight size={16} /></Link>
        </div>
      </div>
    )
  }

  return (
    <div className="container content-section form-shell">
      <div className="project-intro">
        <span className="mono">PROJECT ENQUIRY · NO OBLIGATION</span>
        <h2>Tell us what you have in mind.</h2>
        <p>Share a little about your organisation and what you want to achieve. We will review the brief, clarify the scope where necessary and prepare a tailored quotation. Submitting an enquiry does not commit you to a project.</p>
        <p className="project-pricing-note">Website packages start at <strong>UGX 950,000</strong>. <Link href="/pricing">View starting prices <ArrowUpRight size={14} /></Link></p>
      </div>

      <div className="form-progress" aria-label={`Step ${step + 1} of ${steps.length}`}>
        <div className="progress-line"><span style={{ width: `${((step + 1) / steps.length) * 100}%` }} /></div>
        {steps.map((label, index) => (
          <button key={label} type="button" onClick={() => index < step && setStep(index)} disabled={index >= step || isSubmitting} className={index === step ? 'current' : index < step ? 'complete' : ''} aria-current={index === step ? 'step' : undefined}>
            <i>{index < step ? <Check size={14} /> : `0${index + 1}`}</i><span>{label}</span>
          </button>
        ))}
      </div>

      <form className="project-form" onSubmit={handleSubmit} noValidate>
        <div className="form-heading">
          <span className="mono">STEP 0{step + 1} / 0{steps.length}</span>
          <h2>{steps[step]}</h2>
          <p>{['A little about the person and organisation behind the project.', 'What would you like to make possible?', 'Help us understand the right starting point. These details are optional.', 'Review your details before submitting your enquiry.'][step]}</p>
        </div>

        {step === 0 && <div className="form-grid">
          {input('Full name', 'name', { required: true })}
          {input('Organisation', 'organisation', { placeholder: 'Optional' })}
          {input('Email address', 'email', { type: 'email', required: true })}
          {input('Telephone / WhatsApp', 'telephone', { type: 'tel', placeholder: '+256…' })}
          {input('Country', 'country', { required: true, placeholder: 'e.g. Uganda' })}
        </div>}

        {step === 1 && <div className="form-grid">
          <label className="field">
            <span>Service selection <b aria-hidden="true"> *</b></span>
            <select required value={form.service} onChange={(event) => update('service', event.target.value)}>
              <option value="">Choose a service</option>
              <option value="Not sure yet — help me scope it">I’m not sure — help me define the right solution</option>
              {projectServices.map((service) => <option key={service}>{service}</option>)}
            </select>
          </label>
          {input('Existing website (optional)', 'website', { type: 'url', placeholder: 'https://…' })}
          <label className="field field-wide">
            <span>Project description <b aria-hidden="true"> *</b></span>
            <textarea rows={5} value={form.description} onChange={(event) => update('description', event.target.value)} placeholder="What are you looking to build or improve? Include important features, challenges or integrations." required />
            <small className="field-hint">A few sentences are enough to get the conversation started.</small>
          </label>
          <label className="field field-wide">
            <span>Primary business objective <small>(optional)</small></span>
            <textarea rows={3} value={form.objective} onChange={(event) => update('objective', event.target.value)} placeholder="What would success enable for your organisation?" />
          </label>
        </div>}

        {step === 2 && <div className="form-grid">
          <label className="field">
            <span>Budget range <small>(optional)</small></span>
            <select value={form.budget} onChange={(event) => update('budget', event.target.value)}>
              <option value="">Prefer not to say</option>
              {['Below UGX 1 million', 'UGX 1–3 million', 'UGX 3–5 million', 'UGX 5–10 million', 'Above UGX 10 million', 'Not yet determined'].map((option) => <option key={option}>{option}</option>)}
            </select>
            <small className="field-hint">This helps us recommend a realistic scope. You can leave it blank.</small>
          </label>
          <label className="field">
            <span>Preferred timeline <small>(optional)</small></span>
            <select value={form.timeline} onChange={(event) => update('timeline', event.target.value)}>
              <option value="">No fixed timeline</option>
              {['As soon as possible', 'Within one month', 'Within three months', 'Flexible'].map((option) => <option key={option}>{option}</option>)}
            </select>
          </label>
        </div>}

        {step === 3 && <>
          <div className="review-grid">
            {[
              ['Full name', form.name], ['Organisation', form.organisation || 'Not provided'],
              ['Email', form.email], ['Telephone', form.telephone || 'Not provided'],
              ['Country', form.country], ['Service', form.service],
              ['Project', form.description], ['Website', form.website || 'Not provided'],
              ['Objective', form.objective || 'Not provided'], ['Budget', form.budget || 'Not provided'],
              ['Timeline', form.timeline || 'Not provided'],
            ].map(([label, value]) => <div key={label}><span className="mono">{label}</span><p>{value}</p></div>)}
          </div>
          <label className="consent-check">
            <input type="checkbox" checked={form.privacy} onChange={(event) => update('privacy', event.target.checked)} />
            <span>I have read the <Link href="/privacy">privacy notice</Link> and consent to my information being used to respond to this enquiry.</span>
          </label>
        </>}

        {errors.length > 0 && <div className="form-errors" role="alert"><strong>Please review the following:</strong>{errors.map((error) => <span key={error}>{error}</span>)}</div>}
        {submissionError && <div className="form-errors" role="alert">{submissionError}</div>}
        {step === 3 && <div className="form-delivery-note" role="note"><Mail size={17} /><p><strong>What happens next?</strong>Your brief will be reviewed by our team. We will contact you if we need clarification and prepare a tailored quotation. No automatic price is generated.</p></div>}

        <div className="form-actions">
          {step > 0 ? <button type="button" className="button button-outline" disabled={isSubmitting} onClick={() => { setStep((current) => current - 1); setErrors([]) }}><ArrowLeft size={16} /> Back</button> : <span className="form-required">* Required fields</span>}
          <button className="button button-blue" type="submit" disabled={isSubmitting}>
            {isSubmitting ? <>Submitting <LoaderCircle size={16} className="animate-spin" /></> : step === 3 ? 'Submit project enquiry' : 'Continue'}
            {!isSubmitting && (step === 3 ? <ArrowUpRight size={16} /> : <ArrowRight size={16} />)}
          </button>
        </div>
      </form>
    </div>
  )
}

export function ContactContent() {
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [reference, setReference] = useState('')
  const [submissionError, setSubmissionError] = useState('')

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (isSubmitting || reference) return
    const form = event.currentTarget
    const data = new FormData(form)
    setIsSubmitting(true)
    setSubmissionError('')

    try {
      const savedReference = await submitEnquiry({
        type: 'contact',
        name: String(data.get('name') ?? '').trim(),
        email: String(data.get('email') ?? '').trim(),
        organisation: String(data.get('organisation') ?? '').trim(),
        topic: String(data.get('topic') ?? ''),
        subject: String(data.get('subject') ?? '').trim(),
        message: String(data.get('message') ?? '').trim(),
        privacyAccepted: true,
      })
      setReference(savedReference)
      form.reset()
    } catch (error) {
      console.error('Contact enquiry submission failed:', error)
      setSubmissionError('We could not submit your message. Please try again. If the problem continues, email ' + company.email + '.')
    } finally {
      setIsSubmitting(false)
    }
  }

  if (reference) {
    return (
      <div className="container content-section contact-layout">
        <div className="form-success" role="status" aria-live="polite">
          <span className="form-success-icon"><Check size={24} /></span>
          <span className="mono">MESSAGE RECEIVED</span>
          <h2>Thank you for getting in touch.</h2>
          <p>Your message has been submitted to Reel Span Digital. Our team will review it and respond using the email address you provided.</p>
          <div className="form-reference"><span className="mono">ENQUIRY REFERENCE</span><strong>{reference}</strong></div>
          <Link className="button button-outline" href="/">Return to homepage <ArrowUpRight size={16} /></Link>
        </div>
      </div>
    )
  }

  return (
    <div className="container content-section contact-layout">
      <div className="contact-details">
        <SectionTitle>REACH OUR TEAM</SectionTitle>
        <p className="contact-lead">Have a question, need support or want to discuss working together? Choose the channel that suits you.</p>
        <a href={`mailto:${company.email}`}><Mail size={16} /> {company.email}<ArrowUpRight size={15} /></a>
        <a href={`mailto:${company.salesEmail}`}><Mail size={16} /> {company.salesEmail}<ArrowUpRight size={15} /></a>
        <a href={`tel:${company.phone}`}>{company.phoneDisplay}<ArrowUpRight size={15} /></a>
        <p>Based in Uganda · Working with organisations across East Africa and internationally.</p>
        <div className="contact-project-callout">
          <span className="mono">READY TO BUILD SOMETHING?</span>
          <strong>Have a project in mind?</strong>
          <p>Share your requirements and request a tailored quotation.</p>
          <Link className="text-link" href="/start-a-project">Start a project <ArrowUpRight size={16} /></Link>
        </div>
      </div>

      <form className="contact-form" onSubmit={handleSubmit}>
        <SectionTitle>SEND A MESSAGE</SectionTitle>
        <p className="contact-form-intro">For general questions, existing client support, partnerships or other enquiries. If you need a project quote, use the dedicated project brief instead.</p>
        <div className="form-grid">
          <label className="field"><span>Full name <b aria-hidden="true"> *</b></span><input required name="name" autoComplete="name" minLength={2} maxLength={100} /></label>
          <label className="field"><span>Email address <b aria-hidden="true"> *</b></span><input required type="email" name="email" autoComplete="email" maxLength={254} /></label>
          <label className="field"><span>Organisation <small>(Optional)</small></span><input name="organisation" autoComplete="organization" maxLength={120} /></label>
          <label className="field">
            <span>What is this about? <b aria-hidden="true"> *</b></span>
            <select name="topic" required defaultValue="">
              <option value="" disabled>Select a reason</option>
              <option>General enquiry</option><option>Existing client support</option><option>Partnership</option><option>Careers</option><option>Other</option>
            </select>
          </label>
          <label className="field field-wide"><span>Subject <small>(Optional)</small></span><input name="subject" maxLength={160} placeholder="A short summary" /></label>
          <label className="field field-wide"><span>Message <b aria-hidden="true"> *</b></span><textarea name="message" rows={6} required minLength={10} maxLength={5000} placeholder="How can we help?" /></label>
        </div>
        <label className="consent-check"><input type="checkbox" required /><span>I have read the <Link href="/privacy">privacy notice</Link> and consent to my information being used to respond.</span></label>
        {submissionError && <div className="form-errors" role="alert">{submissionError}</div>}
        <button className="button button-blue" type="submit" disabled={isSubmitting}>
          {isSubmitting ? <>Submitting <LoaderCircle size={16} className="animate-spin" /></> : 'Submit message'}
          {!isSubmitting && <ArrowUpRight size={16} />}
        </button>
        <p className="form-footnote">Your message is submitted securely and is only accessible to authorised Reel Span administrators.</p>
      </form>
    </div>
  )
}

function SectionTitle({ children }: { children: string }) {
  return <h2 className="mono form-section-title">{children}</h2>
}
