import { NextResponse, type NextRequest } from 'next/server'
import { isDatabaseConfigured } from '@/db'
import { createContactFormToken, verifyContactFormToken } from '@/lib/leads/form-token'
import { createLeadAndNotify } from '@/lib/leads/service'
import { checkRateLimit, getClientIp, hashRateLimitIdentifier } from '@/lib/rate-limit'
import { contactSubmissionSchema } from '@/lib/validation/leads'

export async function GET() {
  return NextResponse.json({ formToken: createContactFormToken() })
}

export async function POST(request: NextRequest) {
  if (!isDatabaseConfigured()) {
    return NextResponse.json(
      { error: 'Contact service is temporarily unavailable.' },
      { status: 503 }
    )
  }

  const ip = getClientIp(request.headers)
  const rl = await checkRateLimit({
    namespace: 'contact:submit',
    identifier: ip,
    limit: 5,
    windowSeconds: 900,
  })
  if (!rl.allowed) {
    return NextResponse.json(
      { error: 'Too many enquiries submitted recently. Please try again later.' },
      {
        status: 429,
        headers: { 'Retry-After': String(rl.retryAfterSeconds) },
      }
    )
  }

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Invalid request body.' }, { status: 400 })
  }

  const parsed = contactSubmissionSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? 'Please check your form details.' },
      { status: 400 }
    )
  }

  // Honeypot check: bots filling the hidden `website` field are rejected without saving
  if (parsed.data.website.trim().length > 0) {
    return NextResponse.json({ error: 'Invalid submission.' }, { status: 400 })
  }

  const tokenCheck = verifyContactFormToken(parsed.data.formToken)
  if (!tokenCheck.valid) {
    return NextResponse.json({ error: tokenCheck.reason }, { status: 400 })
  }

  try {
    const result = await createLeadAndNotify({
      name: parsed.data.name,
      email: parsed.data.email,
      company: parsed.data.company ?? null,
      projectType: parsed.data.projectType,
      message: parsed.data.message,
      ipHash: hashRateLimitIdentifier(ip),
      userAgent: request.headers.get('user-agent')?.slice(0, 300) ?? null,
    })

    return NextResponse.json(
      {
        ok: true,
        leadId: result.lead.id,
        adminDeliveryStatus: result.adminDeliveryStatus,
        confirmationDeliveryStatus: result.confirmationDeliveryStatus,
      },
      { status: 201 }
    )
  } catch {
    return NextResponse.json(
      { error: 'Unable to save your enquiry right now. Please try again.' },
      { status: 500 }
    )
  }
}
