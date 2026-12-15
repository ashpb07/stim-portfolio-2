'use server'

import { revalidatePath } from 'next/cache'
import { eq } from 'drizzle-orm'
import { z } from 'zod'
import { db, siteSettings, TOGGLEABLE_SECTION_IDS, type SectionVisibilityConfig } from '@/db'
import { requirePermission, writeAuditLog } from '@/lib/auth/permissions'
import {
  buildEmailBrandHeader,
  escapeHtml,
  sanitizeEmailError,
  sendTrackedEmail,
} from '@/lib/email/resend'
import { checkRateLimit } from '@/lib/rate-limit'
import { isSectionVisible, parseSectionVisibility } from '@/lib/sections/visibility'
import { CACHE_TAGS, revalidatePublicContent } from '@/lib/services/public-content'
import { siteSettingsInputSchema } from '@/lib/validation/cms'
import type { ActionResult } from './content'

const sectionVisibilityToggleSchema = z.object({
  sectionId: z.enum(TOGGLEABLE_SECTION_IDS),
  visible: z.boolean(),
})

export async function updateSectionVisibilityAction(
  input: unknown
): Promise<ActionResult<{ sectionVisibility: SectionVisibilityConfig }>> {
  try {
    const actor = await requirePermission('settings:write')
    const parsed = sectionVisibilityToggleSchema.safeParse(input)
    if (!parsed.success) {
      return {
        ok: false,
        error: parsed.error.issues[0]?.message ?? 'Invalid section visibility payload.',
      }
    }

    const { sectionId, visible } = parsed.data

    const { oldValue, nextVisibility } = await db.transaction(async (tx) => {
      const rows = await tx
        .select({ sectionVisibility: siteSettings.sectionVisibility })
        .from(siteSettings)
        .where(eq(siteSettings.id, 1))
        .limit(1)
        .for('update')

      const row = rows[0]
      if (!row) {
        throw new Error('Site settings have not been seeded yet.')
      }

      const current = parseSectionVisibility(row.sectionVisibility)
      const prevValue = isSectionVisible(current, sectionId)
      const updated: SectionVisibilityConfig = {
        ...current,
        [sectionId]: visible,
      }

      await tx
        .update(siteSettings)
        .set({
          sectionVisibility: updated,
          updatedAt: new Date(),
        })
        .where(eq(siteSettings.id, 1))

      return { oldValue: prevValue, nextVisibility: updated }
    })

    await writeAuditLog({
      actor,
      action: 'section.visibility_changed',
      entityType: 'site_settings',
      entityId: '1',
      details: {
        sectionId,
        oldValue,
        newValue: visible,
      },
    })

    revalidatePublicContent([CACHE_TAGS.SETTINGS, CACHE_TAGS.PROJECTS])
    revalidatePath('/admin/settings')
    revalidatePath('/admin/projects')

    return { ok: true, data: { sectionVisibility: nextVisibility } }
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Failed to update section visibility.',
    }
  }
}

export async function sendTestEmailAction(): Promise<
  ActionResult<{ status: 'sent' | 'failed' | 'skipped'; error: string | null }>
> {
  try {
    const actor = await requirePermission('settings:write')
    const rate = await checkRateLimit({
      namespace: 'admin-test-email',
      identifier: actor.user.id,
      limit: 5,
      windowSeconds: 600,
    })
    if (!rate.allowed) {
      return {
        ok: false,
        error: `Rate limit reached. Please wait ${rate.retryAfterSeconds}s before sending another test email.`,
      }
    }

    const recipient = process.env.ADMIN_NOTIFICATION_EMAIL?.trim()
    if (!recipient) {
      return { ok: false, error: 'ADMIN_NOTIFICATION_EMAIL is not configured.' }
    }

    const actorName = escapeHtml(actor.user.name || 'Admin')
    const header = buildEmailBrandHeader()
    const result = await sendTrackedEmail({
      kind: 'lead_admin',
      to: recipient,
      subject: '[Test] Stim Solutions Email Configuration',
      html: `
        <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; max-width: 520px; margin: 0 auto; padding: 24px; color: #111; background: #ffffff;">
          ${header}
          <h2 style="margin: 0 0 12px;">Transactional Email Test</h2>
          <p style="line-height: 1.6;">Triggered by ${actorName} from Admin Settings.</p>
          <p style="line-height: 1.6; font-size: 13px; color: #555;">This message was sent to ADMIN_NOTIFICATION_EMAIL only.</p>
        </div>
      `,
      text: `Stim Solutions — Build. Scale. Grow.\n\nTransactional Email Test triggered by ${actor.user.name || 'Admin'} from Admin Settings.`,
    })

    await writeAuditLog({
      actor,
      action: 'settings.email.test',
      entityType: 'email',
      entityId: result.deliveryId ?? undefined,
      details: { status: result.status },
    })

    return {
      ok: true,
      data: {
        status: result.status,
        error: sanitizeEmailError(result.error),
      },
    }
  } catch (err) {
    return {
      ok: false,
      error:
        sanitizeEmailError(err instanceof Error ? err.message : null) ??
        'Failed to send test email.',
    }
  }
}

export async function updateSiteSettingsAction(input: unknown): Promise<ActionResult> {
  try {
    const actor = await requirePermission('settings:write')
    const parsed = siteSettingsInputSchema.safeParse(input)
    if (!parsed.success) {
      return { ok: false, error: parsed.error.issues[0]?.message ?? 'Invalid settings payload.' }
    }

    const d = parsed.data
    await db
      .update(siteSettings)
      .set({
        companyName: d.companyName,
        tagline: d.tagline,
        heroEyebrow: d.heroEyebrow,
        heroHeadline: d.heroHeadline,
        heroSubheadline: d.heroSubheadline,
        processTitle: d.processTitle,
        processSubtitle: d.processSubtitle,
        productsTitle: d.productsTitle,
        productsSubtitle: d.productsSubtitle,
        productsCtaLabel: d.productsCtaLabel,
        productsCtaHref: d.productsCtaHref,
        pricingOptionPrimaryLabel: d.pricingOptionPrimaryLabel,
        pricingOptionAltLabel: d.pricingOptionAltLabel,
        aboutEyebrow: d.aboutEyebrow,
        aboutTitle: d.aboutTitle,
        aboutText: d.aboutText,
        contactEmail: d.contactEmail,
        contactWebsite: d.contactWebsite,
        contactHours: d.contactHours,
        footerTagline: d.footerTagline,
        socialLinks: d.socialLinks,
        footerLinks: d.footerLinks,
        marqueeMedia: d.marqueeMedia,
        decorativeImages: d.decorativeImages,
        seoTitle: d.seoTitle,
        seoDescription: d.seoDescription,
        ogImageMediaId: d.ogImageMediaId ?? null,
        updatedAt: new Date(),
      })
      .where(eq(siteSettings.id, 1))

    await writeAuditLog({
      actor,
      action: 'settings.update',
      entityType: 'site_settings',
      entityId: '1',
      details: {
        companyName: d.companyName,
        pricingToggleConfigured: Boolean(d.pricingOptionPrimaryLabel && d.pricingOptionAltLabel),
      },
    })

    revalidatePublicContent([CACHE_TAGS.SETTINGS])
    revalidatePath('/admin/settings')
    return { ok: true }
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Failed to save settings.' }
  }
}
