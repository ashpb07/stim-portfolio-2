import { NextResponse, type NextRequest } from 'next/server'
import { toNextJsHandler } from 'better-auth/next-js'
import { getAuth } from '@/lib/auth/auth'
import { isDatabaseConfigured } from '@/db'
import { checkRateLimit, getClientIp } from '@/lib/rate-limit'

export const dynamic = 'force-dynamic'

function resolveHandler() {
  return toNextJsHandler(getAuth())
}

export async function GET(request: NextRequest) {
  if (!isDatabaseConfigured() || !process.env.BETTER_AUTH_SECRET?.trim()) {
    return NextResponse.json({ error: 'Authentication is not configured.' }, { status: 503 })
  }
  const handler = resolveHandler()
  return handler.GET(request)
}

export async function POST(request: NextRequest) {
  if (!isDatabaseConfigured() || !process.env.BETTER_AUTH_SECRET?.trim()) {
    return NextResponse.json({ error: 'Authentication is not configured.' }, { status: 503 })
  }

  const pathname = request.nextUrl.pathname

  // Defense-in-depth: block public sign-up paths explicitly at the route layer too
  if (pathname.endsWith('/sign-up/email') || pathname.includes('/sign-up')) {
    return NextResponse.json({ error: 'Public registration is disabled.' }, { status: 403 })
  }

  const ip = getClientIp(request.headers)

  if (pathname.endsWith('/sign-in/email')) {
    const rl = await checkRateLimit({
      namespace: 'auth:signin',
      identifier: ip,
      limit: 10,
      windowSeconds: 900,
    })
    if (!rl.allowed) {
      return NextResponse.json(
        { message: 'Too many attempts. Please try again later.' },
        {
          status: 429,
          headers: { 'Retry-After': String(rl.retryAfterSeconds) },
        }
      )
    }
  } else if (
    pathname.endsWith('/request-password-reset') ||
    pathname.endsWith('/forget-password')
  ) {
    const rl = await checkRateLimit({
      namespace: 'auth:forgot',
      identifier: ip,
      limit: 5,
      windowSeconds: 900,
    })
    if (!rl.allowed) {
      return NextResponse.json(
        { message: 'Too many attempts. Please try again later.' },
        {
          status: 429,
          headers: { 'Retry-After': String(rl.retryAfterSeconds) },
        }
      )
    }
  } else if (pathname.endsWith('/reset-password')) {
    const rl = await checkRateLimit({
      namespace: 'auth:reset',
      identifier: ip,
      limit: 8,
      windowSeconds: 900,
    })
    if (!rl.allowed) {
      return NextResponse.json(
        { message: 'Too many attempts. Please try again later.' },
        {
          status: 429,
          headers: { 'Retry-After': String(rl.retryAfterSeconds) },
        }
      )
    }
  }

  const handler = resolveHandler()
  const response = await handler.POST(request)

  // Ensure sign-in errors remain generic and do not reveal account existence
  if (pathname.endsWith('/sign-in/email') && response.status >= 400 && response.status < 500) {
    return NextResponse.json({ message: 'Invalid email or password.' }, { status: 401 })
  }

  return response
}
