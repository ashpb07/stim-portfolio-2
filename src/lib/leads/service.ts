import { eq } from 'drizzle-orm'
import { db, emailDeliveries, leads } from '@/db'
import {
  buildEmailBrandHeader,
  escapeHtml,
  sanitizeEmailHeader,
  sendTrackedEmail,
} from '@/lib/email/resend'

export function buildLeadAdminNotificationEmail(lead: {
  id: string
  name: string
  email: string
  company?: string | null
  projectType: string
  message: string
}) {
  const safeName = escapeHtml(lead.name)
  const safeEmail = escapeHtml(lead.email)
  const trimmedCompany = lead.company?.trim() || ''
  const safeCompany = trimmedCompany ? escapeHtml(trimmedCompany) : ''
  const safeType = escapeHtml(lead.projectType || 'Not specified')
  const safeMsg = escapeHtml(lead.message).replaceAll('\n', '<br />')
  const subject = sanitizeEmailHeader(`New Stim Solutions enquiry from ${lead.name}`)
  const header = buildEmailBrandHeader()

  return {
    subject,
    html: `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; max-width: 580px; margin: 0 auto; padding: 24px; color: #111; background: #ffffff;">
        ${header}
        <h2 style="margin: 0 0 14px;">New Project Enquiry</h2>
        <p><strong>Name:</strong> ${safeName}</p>
        <p><strong>Email:</strong> ${safeEmail}</p>
        ${safeCompany ? `<p><strong>Company:</strong> ${safeCompany}</p>` : ''}
        <p><strong>Project Type:</strong> ${safeType}</p>
        <p><strong>Message:</strong></p>
        <div style="background: #f5f5f7; padding: 14px; border-radius: 10px; line-height: 1.6;">${safeMsg}</div>
        <p style="font-size: 12px; color: #666; margin-top: 18px; border-top: 1px solid #eee; padding-top: 12px;">
          Stim Solutions — Build. Scale. Grow. · Lead ID: ${escapeHtml(lead.id)}
        </p>
      </div>
    `,
    text: `Stim Solutions — Build. Scale. Grow.\nNew Project Enquiry\n\nName: ${lead.name}\nEmail: ${lead.email}${trimmedCompany ? `\nCompany: ${trimmedCompany}` : ''}\nProject Type: ${lead.projectType || 'Not specified'}\n\nMessage:\n${lead.message}\n\nLead ID: ${lead.id}`,
  }
}

export function buildLeadConfirmationEmail(lead: {
  name: string
  projectType: string
  company?: string | null
}) {
  const safeName = escapeHtml(lead.name)
  const safeType = escapeHtml(lead.projectType || 'your project')
  const trimmedCompany = lead.company?.trim() || ''
  const safeCompanyHtml = trimmedCompany ? ` (${escapeHtml(trimmedCompany)})` : ''
  const companyText = trimmedCompany ? ` (${trimmedCompany})` : ''
  const header = buildEmailBrandHeader()
  return {
    subject: 'We received your enquiry — Stim Solutions',
    html: `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; max-width: 560px; margin: 0 auto; padding: 24px; color: #111; background: #ffffff;">
        ${header}
        <h2 style="margin: 0 0 12px;">Thank you, ${safeName}</h2>
        <p style="line-height: 1.6;">
          We have received your message regarding <strong>${safeType}</strong>${safeCompanyHtml}. Our team will review your details and respond within 24 hours.
        </p>
        <p style="font-size: 12px; color: #666; margin-top: 24px; border-top: 1px solid #eee; padding-top: 12px;">
          Stim Solutions — Build. Scale. Grow.
        </p>
      </div>
    `,
    text: `Stim Solutions — Build. Scale. Grow.\n\nHi ${lead.name},\n\nThank you for contacting Stim Solutions regarding ${lead.projectType || 'your project'}${companyText}. We have received your message and will get back to you within 24 hours.\n\n— Stim Solutions`,
  }
}

export async function createLeadAndNotify(input: {
  name: string
  email: string
  company?: string | null
  projectType: string
  message: string
  ipHash: string | null
  userAgent: string | null
}) {
  // 1. Always persist the lead FIRST before attempting email delivery
  const inserted = await db
    .insert(leads)
    .values({
      name: input.name,
      email: input.email,
      company: input.company?.trim() || null,
      projectType: input.projectType,
      message: input.message,
      status: 'new',
      ipHash: input.ipHash,
      userAgent: input.userAgent,
    })
    .returning()

  const lead = inserted[0]!

  // 2. Send admin notification (if ADMIN_NOTIFICATION_EMAIL is set)
  const adminEmail = process.env.ADMIN_NOTIFICATION_EMAIL?.trim()
  let adminDeliveryStatus = 'skipped'
  if (adminEmail) {
    const adminMail = buildLeadAdminNotificationEmail(lead)
    const adminResult = await sendTrackedEmail({
      kind: 'lead_admin',
      to: adminEmail,
      subject: adminMail.subject,
      html: adminMail.html,
      text: adminMail.text,
      leadId: lead.id,
      replyTo: lead.email,
    })
    adminDeliveryStatus = adminResult.status
  }

  // 3. Send sender confirmation (failures logged gracefully in email_deliveries)
  const confirmMail = buildLeadConfirmationEmail(lead)
  const confirmResult = await sendTrackedEmail({
    kind: 'lead_confirmation',
    to: lead.email,
    subject: confirmMail.subject,
    html: confirmMail.html,
    text: confirmMail.text,
    leadId: lead.id,
  })

  return {
    lead,
    adminDeliveryStatus,
    confirmationDeliveryStatus: confirmResult.status,
  }
}

export async function retryEmailDeliveryById(deliveryId: string) {
  const rows = await db
    .select()
    .from(emailDeliveries)
    .where(eq(emailDeliveries.id, deliveryId))
    .limit(1)
  const delivery = rows[0]
  if (!delivery) {
    throw new Error('Email delivery record not found.')
  }
  if (!delivery.leadId) {
    throw new Error('Cannot retry non-lead email delivery automatically.')
  }

  const leadRows = await db.select().from(leads).where(eq(leads.id, delivery.leadId)).limit(1)
  const lead = leadRows[0]
  if (!lead) {
    throw new Error('Associated lead no longer exists.')
  }

  await db
    .update(emailDeliveries)
    .set({ attempts: delivery.attempts + 1 })
    .where(eq(emailDeliveries.id, delivery.id))

  if (delivery.kind === 'lead_admin') {
    const mail = buildLeadAdminNotificationEmail(lead)
    return sendTrackedEmail({
      kind: 'lead_admin',
      to: delivery.recipientEmail,
      subject: mail.subject,
      html: mail.html,
      text: mail.text,
      leadId: lead.id,
      replyTo: lead.email,
      existingDeliveryId: delivery.id,
    })
  }

  const mail = buildLeadConfirmationEmail(lead)
  return sendTrackedEmail({
    kind: 'lead_confirmation',
    to: delivery.recipientEmail,
    subject: mail.subject,
    html: mail.html,
    text: mail.text,
    leadId: lead.id,
    existingDeliveryId: delivery.id,
  })
}
