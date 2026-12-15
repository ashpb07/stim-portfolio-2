import { and, asc, eq, inArray } from 'drizzle-orm'
import { revalidatePath, revalidateTag, unstable_cache } from 'next/cache'
import { ensureHttpsCloudinaryUrl } from '@/lib/media/urls'
import { parseSectionVisibility, type SectionVisibilityConfig } from '@/lib/sections/visibility'
import {
  db,
  heroStats,
  isDatabaseConfigured,
  media,
  pricingFeatures,
  pricingPlans,
  processSteps,
  projectMedia,
  projects,
  serviceMedia,
  services,
  siteSettings,
  teamMembers,
  testimonials,
  type DecorativeImagesConfig,
  type FooterLinkItem,
  type MarqueeMediaItem,
  type ProcessStepIcon,
  type SocialLinks,
} from '@/db'

export class DatabaseNotConfiguredError extends Error {
  constructor() {
    super('DATABASE_URL is not configured. Database content cannot be loaded.')
    this.name = 'DatabaseNotConfiguredError'
  }
}

export const CACHE_TAGS = {
  ALL: 'public-content',
  SETTINGS: 'site-settings',
  HERO_STATS: 'hero-stats',
  PROCESS: 'process-steps',
  SERVICES: 'services',
  PROJECTS: 'projects',
  PRICING: 'pricing',
  TEAM: 'team',
  TESTIMONIALS: 'testimonials',
} as const

export interface ResolvedMediaAsset {
  id: string | null
  url: string
  resourceType: 'image' | 'video' | 'raw'
  altText: string
  posterUrl: string | null
  captionsUrl: string | null
  width: number | null
  height: number | null
}

export interface PublicHeroStat {
  id: string
  value: string
  label: string
}

export interface PublicServiceMedia {
  id: string
  asset: ResolvedMediaAsset
}

export interface PublicService {
  id: string
  slug: string
  numberLabel: string
  name: string
  description: string
  tags: string[]
  previewMedia: PublicServiceMedia[]
}

export interface PublicProjectMedia {
  id: string
  slot: 'c1a' | 'c1b' | 'c2' | 'gallery'
  asset: ResolvedMediaAsset
}

export interface PublicProject {
  id: string
  slug: string
  numberLabel: string
  category: string
  title: string
  summary: string
  description: string
  clientName: string | null
  projectUrl: string | null
  deliverables: string[]
  featured: boolean
  status: 'draft' | 'published'
  media: PublicProjectMedia[]
}

export interface PublicPricingPlan {
  id: string
  slug: string
  name: string
  price: string
  billingPeriod: string
  captionText: string | null
  priceAmount: number | null
  altPriceText: string | null
  altPeriodText: string | null
  altCaptionText: string | null
  altPriceAmount: number | null
  description: string
  featured: boolean
  ctaLabel: string
  features: string[]
}

export interface PublicTeamMember {
  id: string
  slug: string
  name: string
  role: string
  icon: string
  bio: string
  avatar: ResolvedMediaAsset | null
}

export interface PublicTestimonial {
  id: string
  slug: string
  authorName: string
  authorRole: string
  company: string
  quote: string
  avatar: ResolvedMediaAsset | null
}

export interface PublicMarqueeItem {
  id: string
  row: 1 | 2
  asset: ResolvedMediaAsset
}

export interface PublicProcessStep {
  id: string
  title: string
  phaseLabel: string
  weekStart: number
  weekEnd: number
  icon: ProcessStepIcon
}

export interface PublicProductCollageItem {
  id: string
  projectSlug: string
  projectTitle: string
  altText: string
  url: string
  width: number
  height: number
}

export interface PublicSiteSettings {
  companyName: string
  tagline: string
  heroEyebrow: string
  heroHeadline: string
  heroSubheadline: string
  processTitle: string
  processSubtitle: string
  productsTitle: string
  productsSubtitle: string
  productsCtaLabel: string
  productsCtaHref: string
  pricingOptionPrimaryLabel: string | null
  pricingOptionAltLabel: string | null
  aboutEyebrow: string
  aboutTitle: string
  aboutText: string
  contactEmail: string
  contactWebsite: string
  contactHours: string
  footerTagline: string
  socialLinks: SocialLinks
  footerLinks: FooterLinkItem[]
  marqueeItems: PublicMarqueeItem[]
  decorativeImages: {
    moon: ResolvedMediaAsset | null
    p59: ResolvedMediaAsset | null
    lego: ResolvedMediaAsset | null
    grp: ResolvedMediaAsset | null
  }
  sectionVisibility: SectionVisibilityConfig
  seoTitle: string
  seoDescription: string
  ogImageUrl: string | null
}

export interface PublicHomeData {
  settings: PublicSiteSettings
  heroStats: PublicHeroStat[]
  processSteps: PublicProcessStep[]
  productsCollage: PublicProductCollageItem[]
  services: PublicService[]
  projects: PublicProject[]
  pricingPlans: PublicPricingPlan[]
  teamMembers: PublicTeamMember[]
  testimonials: PublicTestimonial[]
}

function assertDb(): void {
  if (!isDatabaseConfigured()) {
    throw new DatabaseNotConfiguredError()
  }
}

async function loadMediaMap(ids: string[]) {
  const uniqueIds = Array.from(new Set(ids.filter(Boolean)))
  if (uniqueIds.length === 0) {
    return new Map<string, typeof media.$inferSelect>()
  }
  const rows = await db.select().from(media).where(inArray(media.id, uniqueIds))
  return new Map(rows.map((row) => [row.id, row]))
}

function toResolvedAsset(
  mediaRow: typeof media.$inferSelect | undefined,
  fallbackUrl: string | null | undefined,
  fallbackAlt = ''
): ResolvedMediaAsset | null {
  if (mediaRow) {
    return {
      id: mediaRow.id,
      url: ensureHttpsCloudinaryUrl(mediaRow.secureUrl),
      resourceType: mediaRow.resourceType,
      altText: mediaRow.altText || fallbackAlt,
      posterUrl: mediaRow.posterUrl ? ensureHttpsCloudinaryUrl(mediaRow.posterUrl) : null,
      captionsUrl: mediaRow.captionsUrl,
      width: mediaRow.width,
      height: mediaRow.height,
    }
  }
  if (fallbackUrl) {
    return {
      id: null,
      url: fallbackUrl,
      resourceType: 'image',
      altText: fallbackAlt,
      posterUrl: null,
      captionsUrl: null,
      width: null,
      height: null,
    }
  }
  return null
}

async function fetchSiteSettingsUncached(): Promise<PublicSiteSettings> {
  assertDb()
  const rows = await db.select().from(siteSettings).where(eq(siteSettings.id, 1)).limit(1)
  const row = rows[0]
  if (!row) {
    throw new Error('Site settings have not been seeded in the database.')
  }

  const marqueeCfg = (row.marqueeMedia ?? []) as MarqueeMediaItem[]
  const decCfg = (row.decorativeImages ?? {}) as DecorativeImagesConfig

  const mediaIds: string[] = []
  for (const item of marqueeCfg) {
    if (item.mediaId) mediaIds.push(item.mediaId)
  }
  for (const key of ['moon', 'p59', 'lego', 'grp'] as const) {
    const id = decCfg[key]?.mediaId
    if (id) mediaIds.push(id)
  }
  if (row.ogImageMediaId) mediaIds.push(row.ogImageMediaId)

  const mediaMap = await loadMediaMap(mediaIds)

  const marqueeItems: PublicMarqueeItem[] = marqueeCfg
    .map((item) => {
      const mediaRow = item.mediaId ? mediaMap.get(item.mediaId) : undefined
      // Do not hotlink legacy third-party motionsites.ai URLs
      const safeFallback =
        item.fallbackUrl && !item.fallbackUrl.includes('motionsites.ai') ? item.fallbackUrl : null
      const asset = toResolvedAsset(mediaRow, safeFallback, item.alt ?? '')
      if (!asset) return null
      const resolvedAlt = item.alt?.trim() || asset.altText
      return {
        id: item.id,
        row: item.row,
        asset: { ...asset, altText: resolvedAlt },
      }
    })
    .filter((item): item is PublicMarqueeItem => item !== null)

  const resolveDec = (key: 'moon' | 'p59' | 'lego' | 'grp'): ResolvedMediaAsset | null => {
    const entry = decCfg[key]
    if (!entry) return null
    return toResolvedAsset(
      entry.mediaId ? mediaMap.get(entry.mediaId) : undefined,
      entry.fallbackUrl,
      entry.alt ?? ''
    )
  }

  const ogMedia = row.ogImageMediaId ? mediaMap.get(row.ogImageMediaId) : undefined

  return {
    companyName: row.companyName,
    tagline: row.tagline,
    heroEyebrow: row.heroEyebrow,
    heroHeadline: row.heroHeadline,
    heroSubheadline: row.heroSubheadline,
    processTitle: row.processTitle,
    processSubtitle: row.processSubtitle,
    productsTitle: row.productsTitle,
    productsSubtitle: row.productsSubtitle,
    productsCtaLabel: row.productsCtaLabel,
    productsCtaHref: row.productsCtaHref,
    pricingOptionPrimaryLabel: row.pricingOptionPrimaryLabel ?? null,
    pricingOptionAltLabel: row.pricingOptionAltLabel ?? null,
    aboutEyebrow: row.aboutEyebrow,
    aboutTitle: row.aboutTitle,
    aboutText: row.aboutText,
    contactEmail: row.contactEmail,
    contactWebsite: row.contactWebsite,
    contactHours: row.contactHours,
    footerTagline: row.footerTagline,
    socialLinks: row.socialLinks ?? {},
    footerLinks: row.footerLinks ?? [],
    marqueeItems,
    decorativeImages: {
      moon: resolveDec('moon'),
      p59: resolveDec('p59'),
      lego: resolveDec('lego'),
      grp: resolveDec('grp'),
    },
    sectionVisibility: parseSectionVisibility(row.sectionVisibility),
    seoTitle: row.seoTitle,
    seoDescription: row.seoDescription,
    ogImageUrl: ogMedia?.secureUrl ? ensureHttpsCloudinaryUrl(ogMedia.secureUrl) : null,
  }
}

async function fetchPublishedHeroStatsUncached(): Promise<PublicHeroStat[]> {
  assertDb()
  const rows = await db
    .select({
      id: heroStats.id,
      value: heroStats.value,
      label: heroStats.label,
    })
    .from(heroStats)
    .where(eq(heroStats.status, 'published'))
    .orderBy(asc(heroStats.sortOrder), asc(heroStats.createdAt))
  return rows
}

async function fetchPublishedServicesUncached(): Promise<PublicService[]> {
  assertDb()
  const rows = await db
    .select({
      id: services.id,
      slug: services.slug,
      numberLabel: services.numberLabel,
      name: services.name,
      description: services.description,
      tags: services.tags,
    })
    .from(services)
    .where(eq(services.status, 'published'))
    .orderBy(asc(services.sortOrder), asc(services.createdAt))

  if (rows.length === 0) return []

  const serviceIds = rows.map((s) => s.id)
  const smRows = await db
    .select()
    .from(serviceMedia)
    .where(inArray(serviceMedia.serviceId, serviceIds))
    .orderBy(asc(serviceMedia.sortOrder), asc(serviceMedia.createdAt))

  const mediaMap = await loadMediaMap(smRows.map((sm) => sm.mediaId))
  const mediaByService = new Map<string, PublicServiceMedia[]>()

  for (const sm of smRows) {
    const mediaRow = mediaMap.get(sm.mediaId)
    if (!mediaRow || mediaRow.resourceType !== 'image') continue

    const list = mediaByService.get(sm.serviceId) ?? []
    list.push({
      id: sm.id,
      asset: {
        id: mediaRow.id,
        url: ensureHttpsCloudinaryUrl(mediaRow.secureUrl),
        resourceType: mediaRow.resourceType,
        // Override alt text takes priority; fall back to media library alt text when empty
        altText: sm.altText.trim() || mediaRow.altText.trim() || '',
        posterUrl: mediaRow.posterUrl ? ensureHttpsCloudinaryUrl(mediaRow.posterUrl) : null,
        captionsUrl: mediaRow.captionsUrl,
        width: mediaRow.width,
        height: mediaRow.height,
      },
    })
    mediaByService.set(sm.serviceId, list)
  }

  return rows.map((row) => ({
    id: row.id,
    slug: row.slug,
    numberLabel: row.numberLabel,
    name: row.name,
    description: row.description,
    tags: Array.isArray(row.tags) ? row.tags : [],
    previewMedia: mediaByService.get(row.id) ?? [],
  }))
}

async function fetchProjectsByFilter(opts: {
  onlyPublished: boolean
  slug?: string
}): Promise<PublicProject[]> {
  assertDb()
  const allRows = opts.slug
    ? await db.select().from(projects).where(eq(projects.slug, opts.slug)).limit(1)
    : opts.onlyPublished
      ? await db
          .select()
          .from(projects)
          .where(eq(projects.status, 'published'))
          .orderBy(asc(projects.sortOrder), asc(projects.createdAt))
      : await db.select().from(projects).orderBy(asc(projects.sortOrder), asc(projects.createdAt))

  const filtered = opts.onlyPublished ? allRows.filter((p) => p.status === 'published') : allRows
  if (filtered.length === 0) return []

  const projectIds = filtered.map((p) => p.id)
  const pmRows = await db
    .select()
    .from(projectMedia)
    .where(inArray(projectMedia.projectId, projectIds))
    .orderBy(asc(projectMedia.sortOrder), asc(projectMedia.createdAt))

  const mediaIds = pmRows.map((pm) => pm.mediaId).filter((id): id is string => Boolean(id))
  const mediaMap = await loadMediaMap(mediaIds)

  const mediaByProject = new Map<string, PublicProjectMedia[]>()
  for (const pm of pmRows) {
    const asset = toResolvedAsset(
      pm.mediaId ? mediaMap.get(pm.mediaId) : undefined,
      pm.fallbackUrl,
      pm.altText
    )
    if (!asset) continue
    const list = mediaByProject.get(pm.projectId) ?? []
    list.push({
      id: pm.id,
      slot: pm.slot,
      asset,
    })
    mediaByProject.set(pm.projectId, list)
  }

  return filtered.map((p) => ({
    id: p.id,
    slug: p.slug,
    numberLabel: p.numberLabel,
    category: p.category,
    title: p.title,
    summary: p.summary,
    description: p.description,
    clientName: p.clientName,
    projectUrl: p.projectUrl,
    deliverables: Array.isArray(p.deliverables) ? p.deliverables : [],
    featured: p.featured,
    status: p.status,
    media: mediaByProject.get(p.id) ?? [],
  }))
}

async function fetchPublishedPricingUncached(): Promise<PublicPricingPlan[]> {
  assertDb()
  const plans = await db
    .select()
    .from(pricingPlans)
    .where(eq(pricingPlans.status, 'published'))
    .orderBy(asc(pricingPlans.sortOrder), asc(pricingPlans.createdAt))

  if (plans.length === 0) return []

  const planIds = plans.map((p) => p.id)
  const features = await db
    .select()
    .from(pricingFeatures)
    .where(inArray(pricingFeatures.planId, planIds))
    .orderBy(asc(pricingFeatures.sortOrder), asc(pricingFeatures.createdAt))

  const featuresByPlan = new Map<string, string[]>()
  for (const feat of features) {
    const list = featuresByPlan.get(feat.planId) ?? []
    list.push(feat.label)
    featuresByPlan.set(feat.planId, list)
  }

  return plans.map((plan) => ({
    id: plan.id,
    slug: plan.slug,
    name: plan.name,
    price: plan.price,
    billingPeriod: plan.billingPeriod,
    captionText: plan.captionText ?? null,
    priceAmount: plan.priceAmount ?? null,
    altPriceText: plan.altPriceText ?? null,
    altPeriodText: plan.altPeriodText ?? null,
    altCaptionText: plan.altCaptionText ?? null,
    altPriceAmount: plan.altPriceAmount ?? null,
    description: plan.description,
    featured: plan.featured,
    ctaLabel: plan.ctaLabel,
    features: featuresByPlan.get(plan.id) ?? [],
  }))
}

async function fetchPublishedTeamUncached(): Promise<PublicTeamMember[]> {
  assertDb()
  const members = await db
    .select()
    .from(teamMembers)
    .where(eq(teamMembers.status, 'published'))
    .orderBy(asc(teamMembers.sortOrder), asc(teamMembers.createdAt))

  const mediaIds = members.map((m) => m.avatarMediaId).filter((id): id is string => Boolean(id))
  const mediaMap = await loadMediaMap(mediaIds)

  return members.map((member) => ({
    id: member.id,
    slug: member.slug,
    name: member.name,
    role: member.role,
    icon: member.icon,
    bio: member.bio,
    avatar: member.avatarMediaId
      ? toResolvedAsset(mediaMap.get(member.avatarMediaId), null, member.name)
      : null,
  }))
}

async function fetchPublishedTestimonialsUncached(): Promise<PublicTestimonial[]> {
  assertDb()
  const rows = await db
    .select()
    .from(testimonials)
    .where(eq(testimonials.status, 'published'))
    .orderBy(asc(testimonials.sortOrder), asc(testimonials.createdAt))

  const mediaIds = rows.map((t) => t.avatarMediaId).filter((id): id is string => Boolean(id))
  const mediaMap = await loadMediaMap(mediaIds)

  return rows.map((row) => ({
    id: row.id,
    slug: row.slug,
    authorName: row.authorName,
    authorRole: row.authorRole,
    company: row.company,
    quote: row.quote,
    avatar: row.avatarMediaId
      ? toResolvedAsset(mediaMap.get(row.avatarMediaId), null, row.authorName)
      : null,
  }))
}

async function fetchPublishedProcessStepsUncached(): Promise<PublicProcessStep[]> {
  assertDb()
  return db
    .select({
      id: processSteps.id,
      title: processSteps.title,
      phaseLabel: processSteps.phaseLabel,
      weekStart: processSteps.weekStart,
      weekEnd: processSteps.weekEnd,
      icon: processSteps.icon,
    })
    .from(processSteps)
    .where(eq(processSteps.status, 'published'))
    .orderBy(asc(processSteps.sortOrder), asc(processSteps.createdAt))
}

async function fetchPublishedProductsCollageUncached(): Promise<PublicProductCollageItem[]> {
  assertDb()
  const rows = await db
    .select({
      id: projectMedia.id,
      altText: projectMedia.altText,
      projectSlug: projects.slug,
      projectTitle: projects.title,
      mediaSecureUrl: media.secureUrl,
      mediaResourceType: media.resourceType,
      mediaAltText: media.altText,
    })
    .from(projectMedia)
    .innerJoin(projects, eq(projectMedia.projectId, projects.id))
    .innerJoin(media, eq(projectMedia.mediaId, media.id))
    .where(
      and(
        eq(projectMedia.showInProductsCollage, true),
        eq(projects.status, 'published'),
        eq(media.resourceType, 'image')
      )
    )
    .orderBy(
      asc(projectMedia.productsSortOrder),
      asc(projects.sortOrder),
      asc(projectMedia.createdAt)
    )
    .limit(20)

  return rows
    .filter((row) => !row.mediaSecureUrl.includes('images.higgs.ai'))
    .map((row) => ({
      id: row.id,
      projectSlug: row.projectSlug,
      projectTitle: row.projectTitle,
      altText: row.altText.trim() || row.mediaAltText.trim() || row.projectTitle,
      url: ensureHttpsCloudinaryUrl(row.mediaSecureUrl),
      width: 360,
      height: 480,
    }))
}

export const getPublicSiteSettings = unstable_cache(
  fetchSiteSettingsUncached,
  ['public-site-settings-v3'],
  { tags: [CACHE_TAGS.ALL, CACHE_TAGS.SETTINGS], revalidate: 3600 }
)

export const getPublishedProjects = unstable_cache(
  () => fetchProjectsByFilter({ onlyPublished: true }),
  ['public-published-projects'],
  { tags: [CACHE_TAGS.ALL, CACHE_TAGS.PROJECTS], revalidate: 3600 }
)

export async function getPublishedProjectBySlug(slug: string): Promise<PublicProject | null> {
  const cached = unstable_cache(
    async () => {
      const list = await fetchProjectsByFilter({ onlyPublished: true, slug })
      return list[0] ?? null
    },
    ['public-project-by-slug', slug],
    { tags: [CACHE_TAGS.ALL, CACHE_TAGS.PROJECTS, `project:${slug}`], revalidate: 3600 }
  )
  return cached()
}

export async function getProjectForPreview(slug: string): Promise<PublicProject | null> {
  const list = await fetchProjectsByFilter({ onlyPublished: false, slug })
  return list[0] ?? null
}

export const getPublicHomeData = unstable_cache(
  async (): Promise<PublicHomeData> => {
    const [
      settings,
      stats,
      processList,
      productsCollageList,
      serviceList,
      projectList,
      plans,
      team,
      testimonialList,
    ] = await Promise.all([
      fetchSiteSettingsUncached(),
      fetchPublishedHeroStatsUncached(),
      fetchPublishedProcessStepsUncached(),
      fetchPublishedProductsCollageUncached(),
      fetchPublishedServicesUncached(),
      fetchProjectsByFilter({ onlyPublished: true }),
      fetchPublishedPricingUncached(),
      fetchPublishedTeamUncached(),
      fetchPublishedTestimonialsUncached(),
    ])

    return {
      settings,
      heroStats: stats,
      processSteps: processList,
      productsCollage: productsCollageList,
      services: serviceList,
      projects: projectList,
      pricingPlans: plans,
      teamMembers: team,
      testimonials: testimonialList,
    }
  },
  ['public-home-data-v5'],
  {
    tags: [
      CACHE_TAGS.ALL,
      CACHE_TAGS.SETTINGS,
      CACHE_TAGS.HERO_STATS,
      CACHE_TAGS.PROCESS,
      CACHE_TAGS.SERVICES,
      CACHE_TAGS.PROJECTS,
      CACHE_TAGS.PRICING,
      CACHE_TAGS.TEAM,
      CACHE_TAGS.TESTIMONIALS,
    ],
    revalidate: 3600,
  }
)

export function revalidatePublicContent(tags: string[] = [CACHE_TAGS.ALL], slug?: string): void {
  const uniqueTags = Array.from(new Set([CACHE_TAGS.ALL, ...tags]))
  for (const tag of uniqueTags) {
    revalidateTag(tag, { expire: 0 })
  }
  revalidatePath('/')
  revalidatePath('/projects')
  revalidatePath('/projects/[slug]', 'page')
  revalidatePath('/sitemap.xml')
  if (slug) {
    revalidateTag(`project:${slug}`, { expire: 0 })
    revalidatePath(`/projects/${slug}`)
  }
}
