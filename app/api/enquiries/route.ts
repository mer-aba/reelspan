import { NextResponse } from 'next/server'
import { z } from 'zod'

export const runtime = 'nodejs'

const optionalText = (max: number) =>
  z.string().trim().max(max).optional().or(z.literal(''))

const baseFields = {
  name: z.string().trim().min(2).max(120),
  email: z.email().max(254),
  organisation: optionalText(160),
  telephone: optionalText(40),
  privacyConsent: z.literal(true),
}

const projectSchema = z.object({
  type: z.literal('project'),
  ...baseFields,
  country: z.string().trim().min(2).max(100),
  service: z.string().trim().min(2).max(120),
  description: z.string().trim().min(20).max(8000),
  existingWebsite: z.union([z.url().max(2048), z.literal('')]).optional(),
  objective: z.string().trim().min(2).max(1000),
  budget: z.string().trim().min(2).max(100),
  timeline: z.string().trim().min(2).max(100),
})

const contactSchema = z.object({
  type: z.literal('contact'),
  ...baseFields,
  subject: z.string().trim().min(2).max(180),
  message: z.string().trim().min(10).max(8000),
})

const enquirySchema = z.discriminatedUnion('type', [
  projectSchema,
  contactSchema,
])

function getSupabaseConfig() {
  const url = process.env.SUPABASE_URL
  const key = process.env.SUPABASE_ANON_KEY

  if (!url || !key) return null

  try {
    const parsed = new URL(url)
    if (parsed.protocol !== 'https:') return null
    return { url: parsed.origin, key }
  } catch {
    return null
  }
}

export async function POST(request: Request) {
  const config = getSupabaseConfig()

  if (!config) {
    return NextResponse.json(
      { error: 'Enquiry submission is temporarily unavailable. Please email our team directly.' },
      { status: 503 },
    )
  }

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Invalid request body.' }, { status: 400 })
  }

  const parsed = enquirySchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Please check the submitted details and try again.', issues: parsed.error.issues.map(({ path, message }) => ({ field: path.join('.'), message })) },
      { status: 400 },
    )
  }

  const value = parsed.data
  const row = value.type === 'project'
    ? {
        enquiry_type: 'project',
        name: value.name,
        email: value.email,
        organisation: value.organisation || null,
        telephone: value.telephone || null,
        country: value.country,
        service: value.service,
        description: value.description,
        existing_website: value.existingWebsite || null,
        objective: value.objective,
        budget: value.budget,
        timeline: value.timeline,
        privacy_consent: value.privacyConsent,
      }
    : {
        enquiry_type: 'contact',
        name: value.name,
        email: value.email,
        organisation: value.organisation || null,
        telephone: value.telephone || null,
        subject: value.subject,
        message: value.message,
        privacy_consent: value.privacyConsent,
      }

  try {
    const response = await fetch(`${config.url}/rest/v1/enquiries`, {
      method: 'POST',
      headers: {
        apikey: config.key,
        Authorization: `Bearer ${config.key}`,
        'Content-Type': 'application/json',
        Prefer: 'return=minimal',
      },
      body: JSON.stringify(row),
      cache: 'no-store',
    })

    if (!response.ok) {
      console.error('Supabase enquiry insert failed:', response.status)
      return NextResponse.json(
        { error: 'We could not submit your enquiry right now. Please try again or email our team.' },
        { status: 502 },
      )
    }

    return NextResponse.json({ ok: true }, { status: 201 })
  } catch (error) {
    console.error('Enquiry submission request failed:', error)
    return NextResponse.json(
      { error: 'We could not submit your enquiry right now. Please try again or email our team.' },
      { status: 502 },
    )
  }
}
