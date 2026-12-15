import type { MetadataRoute } from 'next'
import { headers } from 'next/headers'
import { eq } from 'drizzle-orm'
import { db, isDatabaseConfigured, projects, siteSettings } from '@/db'
import { isSectionVisible, parseSectionVisibility } from '@/lib/sections/visibility'
import { isIndexingAllowed, resolveSiteUrl } from '@/lib/seo/indexing'

export const dynamic = 'force-dynamic'

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  let requestHost: string | null = null
  try {
    const headerStore = await headers()
    requestHost = headerStore.get('x-forwarded-host') ?? headerStore.get('host')
  } catch {
    requestHost = null
  }

  if (!isIndexingAllowed(requestHost)) {
    return []
  }

  const baseUrl = resolveSiteUrl(requestHost)

  const entries: MetadataRoute.Sitemap = [
    { url: `${baseUrl}/`, changeFrequency: 'weekly', priority: 1 },
    { url: `${baseUrl}/privacy`, changeFrequency: 'monthly', priority: 0.3 },
    { url: `${baseUrl}/terms`, changeFrequency: 'monthly', priority: 0.3 },
  ]

  if (isDatabaseConfigured()) {
    try {
      const settingsRows = await db
        .select({ sectionVisibility: siteSettings.sectionVisibility })
        .from(siteSettings)
        .where(eq(siteSettings.id, 1))
        .limit(1)

      const projectsEnabled = isSectionVisible(
        parseSectionVisibility(settingsRows[0]?.sectionVisibility),
        'projects'
      )

      if (projectsEnabled) {
        entries.splice(1, 0, {
          url: `${baseUrl}/projects`,
          changeFrequency: 'weekly',
          priority: 0.8,
        })

        const published = await db
          .select({ slug: projects.slug, updatedAt: projects.updatedAt })
          .from(projects)
          .where(eq(projects.status, 'published'))

        for (const p of published) {
          entries.push({
            url: `${baseUrl}/projects/${p.slug}`,
            lastModified: p.updatedAt,
            changeFrequency: 'monthly',
            priority: 0.7,
          })
        }
      }
    } catch {
      // Ignore DB failure during secretless build checks
    }
  } else {
    entries.splice(1, 0, {
      url: `${baseUrl}/projects`,
      changeFrequency: 'weekly',
      priority: 0.8,
    })
  }

  return entries
}
