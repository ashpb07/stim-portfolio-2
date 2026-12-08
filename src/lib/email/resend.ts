import { Resend } from 'resend'
import { eq } from 'drizzle-orm'
import { db, emailDeliveries, isDatabaseConfigured, type EmailKind } from '@/db'
import { resolveSiteUrl } from '@/lib/seo/indexing'

export function escapeHtml(input: string): string {
  return input
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')
}

/**
 * Strips CR, LF, and NUL bytes to prevent email header injection.
 */
export function sanitizeEmailHeader(input: string): string {
  return input.replace(/[\r\n\0]+/g, ' ').trim()
}

const FREE_MAIL_DOMAINS = new Set([
  'gmail.com',
  'googlemail.com',
  'outlook.com',
  'hotmail.com',
  'live.com',
  'msn.com',
  'yahoo.com',
  'ymail.com',
  'icloud.com',
  'me.com',
  'mac.com',
  'aol.com',
  'proton.me',
  'protonmail.com',
  'zoho.com',
  'gmx.com',
  'mail.com',
  'yandex.com',
])

export function extractEmailDomain(rawEmailFrom: string | undefined): string | null {
  const trimmed = rawEmailFrom?.trim()
  if (!trimmed) return null
  const angleMatch = trimmed.match(/<[^>]*@([^>\s]+)>/)
  if (angleMatch?.[1]) return angleMatch[1].trim().toLowerCase()
  const plainMatch = trimmed.match(/@([^\s>]+)/)
  return plainMatch?.[1] ? plainMatch[1].trim().toLowerCase() : null
}

export function isRestrictedSenderDomain(domain: string | null): boolean {
  if (!domain) return true
  const normalized = domain.trim().toLowerCase()
  if (!normalized) return true
  if (normalized === 'resend.dev' || normalized.endsWith('.resend.dev')) return true
  return FREE_MAIL_DOMAINS.has(normalized)
}

export interface SenderEmailDiagnostics {
  emailFromDomain: string | null
  isUnverifiedOrFreeMail: boolean
  hasResendKey: boolean
  hasAdminNotificationEmail: boolean
}

export function getSenderEmailDiagnostics(
  env: NodeJS.ProcessEnv = process.env
): SenderEmailDiagnostics {
  const rawFrom = env.EMAIL_FROM?.trim() || 'onboarding@resend.dev'
  const emailFromDomain = extractEmailDomain(rawFrom)
  return {
    emailFromDomain,
    isUnverifiedOrFreeMail: isRestrictedSenderDomain(emailFromDomain),
    hasResendKey: Boolean(env.RESEND_API_KEY?.trim()),
    hasAdminNotificationEmail: Boolean(env.ADMIN_NOTIFICATION_EMAIL?.trim()),
  }
}

/**
 * Strips stack trace lines, control bytes, and excessive whitespace from provider errors
 * so admin banners show a clean single-line explanation.
 */
export function sanitizeEmailError(raw: string | null | undefined): string | null {
  if (!raw) return null
  const firstLine =
    raw
      .split(/\r?\n/)
      .map((line) => line.trim())
      .find((line) => line.length > 0 && !/^at\s+/.test(line)) ?? ''
  const cleaned = firstLine.replace(/\s+/g, ' ').trim()
  if (!cleaned) return null
  return cleaned.length > 280 ? `${cleaned.slice(0, 277)}...` : cleaned
}

export interface SendTrackedEmailInput {
  kind: EmailKind
  to: string
  subject: string
  html: string
  text: string
  leadId?: string | null
  replyTo?: string
  existingDeliveryId?: string
}

export interface SendTrackedEmailResult {
  ok: boolean
  deliveryId: string | null
  status: 'sent' | 'failed' | 'skipped'
  providerMessageId: string | null
  error: string | null
}

export type EmailSenderAdapter = (payload: {
  from: string
  to: string
  subject: string
  html: string
  text: string
  replyTo?: string
}) => Promise<{ id: string | null; error: string | null }>

let customEmailSender: EmailSenderAdapter | null = null

export function setCustomEmailSenderForTests(sender: EmailSenderAdapter | null): void {
  customEmailSender = sender
}

async function defaultResendAdapter(payload: {
  from: string
  to: string
  subject: string
  html: string
  text: string
  replyTo?: string
}): Promise<{ id: string | null; error: string | null }> {
  if (
    process.env.NODE_ENV === 'test' ||
    (process.env.NODE_ENV !== 'production' && process.env.EMAIL_TRANSPORT === 'mock')
  ) {
    return { id: `mock-${Date.now()}`, error: null }
  }

  const apiKey = process.env.RESEND_API_KEY?.trim()
  if (!apiKey) {
    return { id: null, error: 'RESEND_API_KEY is not configured.' }
  }

  const resend = new Resend(apiKey)
  const { data, error } = await resend.emails.send({
    from: payload.from,
    to: payload.to,
    subject: payload.subject,
    html: payload.html,
    text: payload.text,
    replyTo: payload.replyTo,
  })

  if (error) {
    return { id: null, error: error.message || 'Resend rejected the email send.' }
  }
  return { id: data?.id ?? null, error: null }
}

export async function sendTrackedEmail(
  input: SendTrackedEmailInput
): Promise<SendTrackedEmailResult> {
  const from = sanitizeEmailHeader(process.env.EMAIL_FROM?.trim() || 'onboarding@resend.dev')
  const to = sanitizeEmailHeader(input.to)
  const subject = sanitizeEmailHeader(input.subject)
  const replyTo = input.replyTo ? sanitizeEmailHeader(input.replyTo) : undefined

  let deliveryId: string | null = input.existingDeliveryId ?? null

  if (isDatabaseConfigured()) {
    if (deliveryId) {
      await db
        .update(emailDeliveries)
        .set({
          status: 'pending',
          lastAttemptAt: new Date(),
        })
        .where(eq(emailDeliveries.id, deliveryId))
    } else {
      const inserted = await db
        .insert(emailDeliveries)
        .values({
          kind: input.kind,
          recipientEmail: to,
          subject,
          leadId: input.leadId ?? null,
          status: 'pending',
          attempts: 1,
          lastAttemptAt: new Date(),
        })
        .returning({ id: emailDeliveries.id })
      deliveryId = inserted[0]?.id ?? null
    }
  }

  const adapter = customEmailSender ?? defaultResendAdapter
  let outcome: { id: string | null; error: string | null }
  try {
    outcome = await adapter({
      from,
      to,
      subject,
      html: input.html,
      text: input.text,
      replyTo,
    })
  } catch (err) {
    outcome = {
      id: null,
      error: err instanceof Error ? err.message : 'Unexpected email transport failure.',
    }
  }

  const finalStatus: 'sent' | 'failed' = outcome.error ? 'failed' : 'sent'
  const cleanError = sanitizeEmailError(outcome.error)

  if (isDatabaseConfigured() && deliveryId) {
    await db
      .update(emailDeliveries)
      .set({
        status: finalStatus,
        providerMessageId: outcome.id,
        errorMessage: cleanError,
        lastAttemptAt: new Date(),
      })
      .where(eq(emailDeliveries.id, deliveryId))
  }

  return {
    ok: finalStatus === 'sent',
    deliveryId,
    status: finalStatus,
    providerMessageId: outcome.id,
    error: cleanError,
  }
}

function getEmailSiteUrl(): string {
  const raw =
    process.env.NEXT_PUBLIC_SITE_URL?.trim() ||
    process.env.BETTER_AUTH_URL?.trim() ||
    resolveSiteUrl()
  return raw.replace(/\/$/, '')
}

export function buildEmailBrandHeader(siteUrl: string = getEmailSiteUrl()): string {
  const logoSrc = escapeHtml(`${siteUrl}/brand/generated/logo-full.png`)
  const safeSiteUrl = escapeHtml(siteUrl)
  return `
    <div style="text-align: center; margin-bottom: 20px;">
      <a href="${safeSiteUrl}" style="text-decoration: none; color: #0b224b; font-weight: 700; font-size: 16px;">
        <img
          src="${logoSrc}"
          alt="Stim Solutions — Build. Scale. Grow."
          width="148"
          height="128"
          style="display: block; margin: 0 auto; border: 0; width: 148px; height: auto;"
        />
      </a>
    </div>
  `
}

export function buildPasswordResetEmail(
  resetUrl: string,
  recipientName: string
): {
  subject: string
  html: string
  text: string
} {
  const safeName = escapeHtml(recipientName || 'there')
  const safeUrl = escapeHtml(resetUrl)
  const header = buildEmailBrandHeader()
  return {
    subject: 'Reset your Stim Solutions password',
    html: `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; max-width: 520px; margin: 0 auto; padding: 24px; color: #111; background: #ffffff;">
        ${header}
        <h2 style="margin: 0 0 12px;">Password Reset Request</h2>
        <p style="line-height: 1.6;">Hi ${safeName},</p>
        <p style="line-height: 1.6;">We received a request to reset your password for your Stim Solutions admin account.</p>
        <p style="margin: 24px 0;">
          <a href="${safeUrl}" style="background: #0071e3; color: #fff; text-decoration: none; padding: 12px 20px; border-radius: 980px; display: inline-block; font-weight: 600;">
            Reset Password
          </a>
        </p>
        <p style="font-size: 13px; color: #555; line-height: 1.5;">
          If you did not request this, you can safely ignore this email. This link expires automatically.
        </p>
        <p style="font-size: 12px; color: #666; margin-top: 20px; border-top: 1px solid #eee; padding-top: 12px;">
          Stim Solutions — Build. Scale. Grow.
        </p>
      </div>
    `,
    text: `Stim Solutions — Build. Scale. Grow.\n\nHi ${recipientName || 'there'},\n\nReset your Stim Solutions password using this link:\n${resetUrl}\n\nIf you did not request this, you can ignore this email.`,
  }
}

export function buildInvitationEmail(
  inviteUrl: string,
  role: string,
  inviterName: string
): {
  subject: string
  html: string
  text: string
} {
  const safeRole = escapeHtml(role)
  const safeInviter = escapeHtml(inviterName)
  const safeUrl = escapeHtml(inviteUrl)
  const header = buildEmailBrandHeader()
  return {
    subject: 'You are invited to Stim Solutions Admin',
    html: `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; max-width: 520px; margin: 0 auto; padding: 24px; color: #111; background: #ffffff;">
        ${header}
        <h2 style="margin: 0 0 12px;">Stim Solutions Team Invitation</h2>
        <p style="line-height: 1.6;">${safeInviter} invited you to join Stim Solutions as an <strong>${safeRole}</strong>.</p>
        <p style="margin: 24px 0;">
          <a href="${safeUrl}" style="background: #0071e3; color: #fff; text-decoration: none; padding: 12px 20px; border-radius: 980px; display: inline-block; font-weight: 600;">
            Accept Invitation
          </a>
        </p>
        <p style="font-size: 13px; color: #555; line-height: 1.5;">
          This invitation link is single-use and expires in 48 hours.
        </p>
        <p style="font-size: 12px; color: #666; margin-top: 20px; border-top: 1px solid #eee; padding-top: 12px;">
          Stim Solutions — Build. Scale. Grow.
        </p>
      </div>
    `,
    text: `Stim Solutions — Build. Scale. Grow.\n\n${inviterName} invited you to join Stim Solutions as an ${role}.\n\nAccept your single-use invitation here (expires in 48 hours):\n${inviteUrl}`,
  }
}
