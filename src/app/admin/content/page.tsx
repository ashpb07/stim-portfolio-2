import { redirect } from 'next/navigation'
import { asc, desc } from 'drizzle-orm'
import {
  db,
  heroStats,
  media,
  pricingFeatures,
  pricingPlans,
  serviceMedia,
  services,
  teamMembers,
  testimonials,
} from '@/db'
import { getOptionalSession, hasPermission } from '@/lib/auth/permissions'
import ContentCmsClient, { type CmsTab } from '@/components/admin/ContentCmsClient'

export const dynamic = 'force-dynamic'

export default async function AdminContentPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>
}) {
  const actor = await getOptionalSession()
  if (!actor) redirect('/login')
  if (!hasPermission(actor.user.role, 'content:read')) redirect('/admin')

  const { tab } = await searchParams
  const validTabs: CmsTab[] = ['services', 'pricing', 'team', 'testimonials', 'stats']
  const initialTab: CmsTab = validTabs.includes(tab as CmsTab) ? (tab as CmsTab) : 'services'

  const [srvRows, srvMediaRows, planRows, featRows, teamRows, testRows, statRows, mediaRows] =
    await Promise.all([
      db.select().from(services).orderBy(asc(services.sortOrder), asc(services.createdAt)),
      db
        .select()
        .from(serviceMedia)
        .orderBy(asc(serviceMedia.sortOrder), asc(serviceMedia.createdAt)),
      db
        .select()
        .from(pricingPlans)
        .orderBy(asc(pricingPlans.sortOrder), asc(pricingPlans.createdAt)),
      db.select().from(pricingFeatures).orderBy(asc(pricingFeatures.sortOrder)),
      db.select().from(teamMembers).orderBy(asc(teamMembers.sortOrder), asc(teamMembers.createdAt)),
      db
        .select()
        .from(testimonials)
        .orderBy(asc(testimonials.sortOrder), asc(testimonials.createdAt)),
      db.select().from(heroStats).orderBy(asc(heroStats.sortOrder), asc(heroStats.createdAt)),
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

  const previewMediaByService = new Map<string, Array<{ mediaId: string; altText: string }>>()
  for (const sm of srvMediaRows) {
    const arr = previewMediaByService.get(sm.serviceId) ?? []
    arr.push({ mediaId: sm.mediaId, altText: sm.altText })
    previewMediaByService.set(sm.serviceId, arr)
  }

  const featsByPlan = new Map<string, string[]>()
  for (const f of featRows) {
    const arr = featsByPlan.get(f.planId) ?? []
    arr.push(f.label)
    featsByPlan.set(f.planId, arr)
  }

  return (
    <ContentCmsClient
      initialTab={initialTab}
      services={srvRows.map((s) => ({
        ...s,
        tags: Array.isArray(s.tags) ? s.tags : [],
        previewMedia: previewMediaByService.get(s.id) ?? [],
      }))}
      pricing={planRows.map((p) => ({ ...p, features: featsByPlan.get(p.id) ?? [] }))}
      team={teamRows}
      testimonials={testRows}
      stats={statRows}
      mediaOptions={mediaRows}
    />
  )
}
