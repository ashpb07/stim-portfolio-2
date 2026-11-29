// @vitest-environment node
import { config } from 'dotenv'
import { afterAll, describe, expect, it } from 'vitest'
import { eq, like } from 'drizzle-orm'
import { NextRequest } from 'next/server'

config({ path: '.env.local', override: false })

const hasDb = Boolean(process.env.DATABASE_URL && process.env.BETTER_AUTH_SECRET)

describe.skipIf(!hasDb)('Phase 3 Auth, Invitations, Rate Limits & Sign-up Refusal (DB)', () => {
  const testPrefix = `test-auth-${Date.now()}`
  const testInviteEmail = `${testPrefix}@example.com`

  afterAll(async () => {
    if (!hasDb) return
    const { db, invitations, rateLimits, user } = await import('@/db')
    await db.delete(invitations).where(like(invitations.email, `${testPrefix}%`))
    await db.delete(user).where(like(user.email, `${testPrefix}%`))
    await db.delete(rateLimits).where(like(rateLimits.key, `test-rl:${testPrefix}%`))
  })

  it('refuses public sign-up at the server auth route', async () => {
    const { POST } = await import('@/app/api/auth/[...all]/route')
    const req = new NextRequest('http://localhost:3000/api/auth/sign-up/email', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Attacker',
        email: `${testPrefix}-signup@example.com`,
        password: 'Password123!',
      }),
    })
    const res = await POST(req)
    expect(res.status).toBe(403)
  })

  it('enforces atomic database-backed rate limits', async () => {
    const { checkRateLimit } = await import('@/lib/rate-limit')
    const id = `${testPrefix}-ip`
    const ns = `test-rl`

    const r1 = await checkRateLimit({ namespace: ns, identifier: id, limit: 2, windowSeconds: 60 })
    const r2 = await checkRateLimit({ namespace: ns, identifier: id, limit: 2, windowSeconds: 60 })
    const r3 = await checkRateLimit({ namespace: ns, identifier: id, limit: 2, windowSeconds: 60 })

    expect(r1.allowed).toBe(true)
    expect(r2.allowed).toBe(true)
    expect(r3.allowed).toBe(false)
    expect(r3.remaining).toBe(0)
  })

  it('enforces single-use and expiry on invitations and stores only token hashes', async () => {
    const { db, invitations } = await import('@/db')
    const { acceptInvitation, generateInvitationToken, verifyInvitationToken } =
      await import('@/lib/auth/invitations')

    const { rawToken, tokenHash } = generateInvitationToken()
    await db.insert(invitations).values({
      email: testInviteEmail,
      role: 'editor',
      tokenHash,
      expiresAt: new Date(Date.now() + 60_000),
    })

    const stored = await db
      .select()
      .from(invitations)
      .where(eq(invitations.tokenHash, tokenHash))
      .limit(1)
    expect(stored[0]?.tokenHash).toBe(tokenHash)

    const verified = await verifyInvitationToken(rawToken)
    expect(verified?.email).toBe(testInviteEmail)

    const accepted = await acceptInvitation({
      rawToken,
      name: 'Test Editor',
      password: 'StrongPassword123!',
    })
    expect(accepted.email).toBe(testInviteEmail)
    expect(accepted.role).toBe('editor')

    // Reuse must be rejected
    await expect(
      acceptInvitation({
        rawToken,
        name: 'Replay User',
        password: 'StrongPassword123!',
      })
    ).rejects.toThrow()

    // Expired invitation must be rejected
    const expired = generateInvitationToken()
    await db.insert(invitations).values({
      email: `${testPrefix}-expired@example.com`,
      role: 'editor',
      tokenHash: expired.tokenHash,
      expiresAt: new Date(Date.now() - 10_000),
    })
    expect(await verifyInvitationToken(expired.rawToken)).toBeNull()
  })

  it('returns generic 401 error on failed login without leaking account existence', async () => {
    const { POST } = await import('@/app/api/auth/[...all]/route')
    const req = new NextRequest('http://localhost:3000/api/auth/sign-in/email', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-forwarded-for': `203.0.113.${Math.floor(Math.random() * 200) + 1}`,
      },
      body: JSON.stringify({
        email: `missing-${testPrefix}@example.com`,
        password: 'WrongPassword123!',
      }),
    })
    const res = await POST(req)
    expect(res.status).toBe(401)
    const body = (await res.json()) as { message?: string }
    expect(body.message).toBe('Invalid email or password.')
  })
})
