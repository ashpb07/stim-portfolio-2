import { redirect } from 'next/navigation'
import { desc, eq } from 'drizzle-orm'
import { db, media, siteSettings } from '@/db'
import { getOptionalSession, hasPermission } from '@/lib/auth/permissions'
import { getSenderEmailDiagnostics } from '@/lib/email/resend'
import { parseSectionVisibility } from '@/lib/sections/visibility'
import SettingsAdminClient from '@/components/admin/SettingsAdminClient'

export const dynamic = 'force-dynamic'

export default async function AdminSettingsPage() {
  const actor = await getOptionalSession()
  if (!actor) redirect('/login')
  if (!hasPermission(actor.user.role, 'settings:write')) redirect('/admin')

  const [settingsRows, mediaRows] = await Promise.all([
    db.select().from(siteSettings).where(eq(siteSettings.id, 1)).limit(1),
    db
      .select({
        id: media.id,
        publicId: media.publicId,
        secureUrl: media.secureUrl,
        resourceType: media.resourceType,
        altText: media.altText,
      })
      .from(media)
      .orderBy(desc(media.createdAt)),
  ])

  const s = settingsRows[0]
  if (!s) {
    return <p>Site settings have not been seeded yet.</p>
  }

  return (
    <SettingsAdminClient
      initial={{
        companyName: s.companyName,
        tagline: s.tagline,
        heroEyebrow: s.heroEyebrow,
        heroHeadline: s.heroHeadline,
        heroSubheadline: s.heroSubheadline,
        processTitle: s.processTitle,
        processSubtitle: s.processSubtitle,
        productsTitle: s.productsTitle,
        productsSubtitle: s.productsSubtitle,
        productsCtaLabel: s.productsCtaLabel,
        productsCtaHref: s.productsCtaHref,
        pricingOptionPrimaryLabel: s.pricingOptionPrimaryLabel ?? '',
        pricingOptionAltLabel: s.pricingOptionAltLabel ?? '',
        aboutEyebrow: s.aboutEyebrow,
        aboutTitle: s.aboutTitle,
        aboutText: s.aboutText,
        contactEmail: s.contactEmail,
        contactWebsite: s.contactWebsite,
        contactHours: s.contactHours,
        footerTagline: s.footerTagline,
        socialLinks: s.socialLinks ?? {},
        footerLinks: s.footerLinks ?? [],
        marqueeMedia: s.marqueeMedia ?? [],
        decorativeImages: s.decorativeImages ?? {},
        sectionVisibility: parseSectionVisibility(s.sectionVisibility),
        seoTitle: s.seoTitle,
        seoDescription: s.seoDescription,
        ogImageMediaId: s.ogImageMediaId,
      }}
      mediaOptions={mediaRows}
      emailDiagnostics={getSenderEmailDiagnostics()}
    />
  )
}
