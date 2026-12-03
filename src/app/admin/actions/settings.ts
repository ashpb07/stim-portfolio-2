'use server'

import { revalidatePath } from 'next/cache'
import { eq } from 'drizzle-orm'
import { db, siteSettings } from '@/db'
import { requirePermission, writeAuditLog } from '@/lib/auth/permissions'
import { CACHE_TAGS, revalidatePublicContent } from '@/lib/services/public-content'
import { siteSettingsInputSchema } from '@/lib/validation/cms'
import type { ActionResult } from './content'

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
      details: { companyName: d.companyName },
    })

    revalidatePublicContent([CACHE_TAGS.SETTINGS])
    revalidatePath('/admin/settings')
    return { ok: true }
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Failed to save settings.' }
  }
}
