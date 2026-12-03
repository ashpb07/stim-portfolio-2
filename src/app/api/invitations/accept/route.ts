import { NextResponse, type NextRequest } from 'next/server'
import { z } from 'zod'
import { isDatabaseConfigured } from '@/db'
import { acceptInvitation } from '@/lib/auth/invitations'
import { checkRateLimit, getClientIp } from '@/lib/rate-limit'

const acceptSchema = z.object({
  token: z.string().min(16).max(256),
  name: z.string().trim().min(2, 'Name is required.').max(100),
  password: z.string().min(8, 'Password must be at least 8 characters.').max(128),
})

export async function POST(request: NextRequest) {
  if (!isDatabaseConfigured()) {
    return NextResponse.json({ error: 'Database is not configured.' }, { status: 503 })
  }

  const ip = getClientIp(request.headers)
  const rl = await checkRateLimit({
    namespace: 'auth:accept-invite',
    identifier: ip,
    limit: 10,
    windowSeconds: 900,
  })
  if (!rl.allowed) {
    return NextResponse.json(
      { error: 'Too many attempts. Please try again later.' },
      { status: 429, headers: { 'Retry-After': String(rl.retryAfterSeconds) } }
    )
  }

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body.' }, { status: 400 })
  }

  const parsed = acceptSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? 'Invalid input.' },
      { status: 400 }
    )
  }

  try {
    const result = await acceptInvitation({
      rawToken: parsed.data.token,
      name: parsed.data.name,
      password: parsed.data.password,
    })
    return NextResponse.json({ ok: true, email: result.email, role: result.role })
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : 'This invitation link is invalid, expired, or has already been used.',
      },
      { status: 400 }
    )
  }
}
