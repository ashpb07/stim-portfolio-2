import type { MetadataRoute } from 'next'
import { eq } from 'drizzle-orm'
import { db, isDatabaseConfigured, projects } from '@/db'

export const dynamic = 'force-dynamic'

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = (
    process.env.NEXT_PUBLIC_SITE_URL?.trim() ||
    (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : 'http://localhost:3000')
  ).replace(/\/$/, '')

  const entries: MetadataRoute.Sitemap = [
    { url: `${baseUrl}/`, changeFrequency: 'weekly', priority: 1 },
    { url: `${baseUrl}/projects`, changeFrequency: 'weekly', priority: 0.8 },
    { url: `${baseUrl}/privacy`, changeFrequency: 'monthly', priority: 0.3 },
    { url: `${baseUrl}/terms`, changeFrequency: 'monthly', priority: 0.3 },
  ]

  if (isDatabaseConfigured()) {
    try {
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
    } catch {
      // Ignore DB failure during secretless build checks
    }
  }

  return entries
}
