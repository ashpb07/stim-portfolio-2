import crypto from 'node:crypto'
import { and, eq, gt, isNull } from 'drizzle-orm'
import { hashPassword } from 'better-auth/crypto'
import { account, db, invitations, user as userTable, type UserRole } from '@/db'
import { buildInvitationEmail, sendTrackedEmail } from '@/lib/email/resend'
import { resolveSiteUrl } from '@/lib/seo/indexing'
import { writeAuditLog, type AuthenticatedActor } from './permissions'

const INVITE_TTL_MS = 48 * 60 * 60 * 1000

function isLocalHostname(hostname: string): boolean {
  const lower = hostname.trim().toLowerCase()
  return (
    lower === 'localhost' ||
    lower === '127.0.0.1' ||
    lower === '0.0.0.0' ||
    lower === '::1' ||
    lower === '[::1]' ||
    lower.endsWith('.localhost')
  )
}

/**
 * Resolves the canonical origin used for one-time invitation URLs.
 * In production, refuses missing or localhost/127.0.0.1 URLs so admins never send broken links.
 */
export function resolveInviteSiteUrl(env: NodeJS.ProcessEnv = process.env): string {
  const isProduction = env.NODE_ENV === 'production'
  const vercelEnv = env.VERCEL_ENV?.trim().toLowerCase()
  const vercelUrl = env.VERCEL_URL?.trim()

  let candidate: string | undefined
  if (vercelEnv === 'preview' && vercelUrl) {
    candidate = `https://${vercelUrl}`
  } else {
    candidate =
      env.NEXT_PUBLIC_SITE_URL?.trim() ||
      env.BETTER_AUTH_URL?.trim() ||
      (vercelUrl ? `https://${vercelUrl}` : undefined)
  }

  if (isProduction) {
    if (!candidate) {
      throw new Error(
        'Cannot create invitation in production: NEXT_PUBLIC_SITE_URL or BETTER_AUTH_URL is not configured.'
      )
    }
    let parsed: URL
    try {
      parsed = new URL(candidate)
    } catch {
      throw new Error(
        'Cannot create invitation in production: configured site URL is invalid. Set a valid HTTPS URL.'
      )
    }
    if (
      isLocalHostname(parsed.hostname) ||
      candidate.toLowerCase().includes('localhost') ||
      candidate.includes('127.0.0.1')
    ) {
      throw new Error(
        'Cannot create invitation in production: site URL points to localhost or 127.0.0.1. Set NEXT_PUBLIC_SITE_URL to your public HTTPS domain.'
      )
    }
    return parsed.origin
  }

  if (candidate) {
    try {
      return new URL(candidate).origin
    } catch {
      // Fall through to resolveSiteUrl in non-production
    }
  }

  return resolveSiteUrl()
}

export function hashInvitationToken(rawToken: string): string {
  return crypto.createHash('sha256').update(rawToken).digest('hex')
}

export function generateInvitationToken(): { rawToken: string; tokenHash: string } {
  const rawToken = crypto.randomBytes(32).toString('base64url')
  const tokenHash = hashInvitationToken(rawToken)
  return { rawToken, tokenHash }
}

export async function createInvitation(input: {
  email: string
  role: UserRole
  actor: AuthenticatedActor
  siteUrl: string
}) {
  const normalizedEmail = input.email.trim().toLowerCase()
  const existingUser = await db
    .select({ id: userTable.id })
    .from(userTable)
    .where(eq(userTable.email, normalizedEmail))
    .limit(1)

  if (existingUser.length > 0) {
    throw new Error('A user with this email already exists.')
  }

  const { rawToken, tokenHash } = generateInvitationToken()
  const expiresAt = new Date(Date.now() + INVITE_TTL_MS)

  const inserted = await db
    .insert(invitations)
    .values({
      email: normalizedEmail,
      role: input.role,
      tokenHash,
      invitedById: input.actor.user.id,
      expiresAt,
    })
    .returning()

  const invite = inserted[0]
  if (!invite) {
    throw new Error('Failed to create invitation.')
  }

  const inviteUrl = `${input.siteUrl.replace(/\/$/, '')}/accept-invite?token=${encodeURIComponent(rawToken)}`
  const mail = buildInvitationEmail(inviteUrl, input.role, input.actor.user.name)
  const emailResult = await sendTrackedEmail({
    kind: 'invitation',
    to: normalizedEmail,
    subject: mail.subject,
    html: mail.html,
    text: mail.text,
  })

  await writeAuditLog({
    actor: input.actor,
    action: 'user.invite.create',
    entityType: 'invitation',
    entityId: invite.id,
    details: {
      email: normalizedEmail,
      role: input.role,
      emailStatus: emailResult.status,
      deliveryId: emailResult.deliveryId,
    },
  })

  return {
    invitation: invite,
    inviteUrl,
    emailResult,
  }
}

export async function resendInvitation(input: {
  invitationId: string
  actor: AuthenticatedActor
  siteUrl: string
}) {
  const { rawToken, tokenHash } = generateInvitationToken()
  const now = new Date()

  // Replace tokenHash atomically so the previous token is invalidated while keeping existing 48h expiresAt
  const updatedRows = await db
    .update(invitations)
    .set({ tokenHash })
    .where(
      and(
        eq(invitations.id, input.invitationId),
        isNull(invitations.acceptedAt),
        isNull(invitations.revokedAt),
        gt(invitations.expiresAt, now)
      )
    )
    .returning()

  const invite = updatedRows[0]
  if (!invite) {
    throw new Error('Only active, unexpired pending invitations can be resent.')
  }

  const inviteUrl = `${input.siteUrl.replace(/\/$/, '')}/accept-invite?token=${encodeURIComponent(rawToken)}`
  const mail = buildInvitationEmail(inviteUrl, invite.role, input.actor.user.name)
  const emailResult = await sendTrackedEmail({
    kind: 'invitation',
    to: invite.email,
    subject: mail.subject,
    html: mail.html,
    text: mail.text,
  })

  await writeAuditLog({
    actor: input.actor,
    action: 'user.invite.resend',
    entityType: 'invitation',
    entityId: invite.id,
    details: {
      email: invite.email,
      role: invite.role,
      emailStatus: emailResult.status,
      deliveryId: emailResult.deliveryId,
    },
  })

  return {
    invitation: invite,
    inviteUrl,
    emailResult,
  }
}

export async function verifyInvitationToken(rawToken: string) {
  if (!rawToken || rawToken.length < 16) {
    return null
  }
  const tokenHash = hashInvitationToken(rawToken)
  const now = new Date()
  const rows = await db
    .select({
      id: invitations.id,
      email: invitations.email,
      role: invitations.role,
      expiresAt: invitations.expiresAt,
    })
    .from(invitations)
    .where(
      and(
        eq(invitations.tokenHash, tokenHash),
        isNull(invitations.acceptedAt),
        isNull(invitations.revokedAt),
        gt(invitations.expiresAt, now)
      )
    )
    .limit(1)

  return rows[0] ?? null
}

export async function acceptInvitation(input: {
  rawToken: string
  name: string
  password: string
}): Promise<{ userId: string; email: string; role: UserRole }> {
  const tokenHash = hashInvitationToken(input.rawToken)
  const passwordHash = await hashPassword(input.password)
  const now = new Date()

  return db.transaction(async (tx) => {
    // Atomically claim the single-use, unexpired, unrevoked invitation
    const claimed = await tx
      .update(invitations)
      .set({ acceptedAt: now })
      .where(
        and(
          eq(invitations.tokenHash, tokenHash),
          isNull(invitations.acceptedAt),
          isNull(invitations.revokedAt),
          gt(invitations.expiresAt, now)
        )
      )
      .returning()

    const invite = claimed[0]
    if (!invite) {
      throw new Error('This invitation link is invalid, expired, or has already been used.')
    }

    const existing = await tx
      .select({ id: userTable.id })
      .from(userTable)
      .where(eq(userTable.email, invite.email))
      .limit(1)

    if (existing.length > 0) {
      throw new Error('An account with this email already exists.')
    }

    const userId = crypto.randomUUID()
    const accountId = crypto.randomUUID()

    await tx.insert(userTable).values({
      id: userId,
      name: input.name.trim(),
      email: invite.email,
      emailVerified: true,
      role: invite.role,
      disabled: false,
      banned: false,
      createdAt: now,
      updatedAt: now,
    })

    await tx.insert(account).values({
      id: accountId,
      accountId: userId,
      providerId: 'credential',
      userId,
      password: passwordHash,
      createdAt: now,
      updatedAt: now,
    })

    return {
      userId,
      email: invite.email,
      role: invite.role,
    }
  })
}
