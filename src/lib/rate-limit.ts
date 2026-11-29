import crypto from 'node:crypto'
import { sql } from 'drizzle-orm'
import { db, isDatabaseConfigured, rateLimits } from '@/db'

export interface RateLimitResult {
  allowed: boolean
  remaining: number
  limit: number
  resetAt: Date
  retryAfterSeconds: number
}

export function getClientIp(headers: Headers): string {
  const forwarded = headers.get('x-forwarded-for')
  if (forwarded) {
    const first = forwarded.split(',')[0]?.trim()
    if (first) return first
  }
  const realIp = headers.get('x-real-ip')?.trim()
  if (realIp) return realIp
  return 'unknown'
}

export function hashRateLimitIdentifier(value: string): string {
  const secret = process.env.BETTER_AUTH_SECRET || 'stim-rate-limit-fallback'
  return crypto.createHmac('sha256', secret).update(value).digest('hex').slice(0, 32)
}

/**
 * Atomic PostgreSQL fixed-window rate limiter backed by `rate_limits`.
 * Uses a single INSERT ... ON CONFLICT DO UPDATE statement so concurrent
 * requests increment atomically without race conditions.
 */
export async function checkRateLimit(options: {
  namespace: string
  identifier: string
  limit: number
  windowSeconds: number
}): Promise<RateLimitResult> {
  const { namespace, identifier, limit, windowSeconds } = options
  if (!isDatabaseConfigured()) {
    throw new Error('DATABASE_URL is required for rate limiting.')
  }

  const key = `${namespace}:${hashRateLimitIdentifier(identifier)}`
  const now = new Date()
  const newExpiresAt = new Date(now.getTime() + windowSeconds * 1000)

  const rows = await db
    .insert(rateLimits)
    .values({
      key,
      count: 1,
      windowStart: now,
      expiresAt: newExpiresAt,
      updatedAt: now,
    })
    .onConflictDoUpdate({
      target: rateLimits.key,
      set: {
        count: sql`CASE WHEN ${rateLimits.expiresAt} <= ${now} THEN 1 ELSE ${rateLimits.count} + 1 END`,
        windowStart: sql`CASE WHEN ${rateLimits.expiresAt} <= ${now} THEN ${now} ELSE ${rateLimits.windowStart} END`,
        expiresAt: sql`CASE WHEN ${rateLimits.expiresAt} <= ${now} THEN ${newExpiresAt} ELSE ${rateLimits.expiresAt} END`,
        updatedAt: now,
      },
    })
    .returning({
      count: rateLimits.count,
      expiresAt: rateLimits.expiresAt,
    })

  const row = rows[0]
  const currentCount = row?.count ?? 1
  const resetAt = row?.expiresAt ?? newExpiresAt
  const allowed = currentCount <= limit
  const remaining = Math.max(0, limit - currentCount)
  const retryAfterSeconds = Math.max(1, Math.ceil((resetAt.getTime() - now.getTime()) / 1000))

  return {
    allowed,
    remaining,
    limit,
    resetAt,
    retryAfterSeconds,
  }
}
