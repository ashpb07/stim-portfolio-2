import type { MetadataRoute } from 'next'
import { headers } from 'next/headers'
import { isIndexingAllowed, resolveSiteUrl } from '@/lib/seo/indexing'

export const dynamic = 'force-dynamic'

export default async function robots(): Promise<MetadataRoute.Robots> {
  let requestHost: string | null = null
  try {
    const headerStore = await headers()
    requestHost = headerStore.get('x-forwarded-host') ?? headerStore.get('host')
  } catch {
    requestHost = null
  }

  const protectedPaths = [
    '/admin',
    '/api',
    '/login',
    '/forgot-password',
    '/reset-password',
    '/accept-invite',
  ]

  if (!isIndexingAllowed(requestHost)) {
    return {
      rules: [
        {
          userAgent: '*',
          disallow: ['/', ...protectedPaths],
        },
      ],
    }
  }

  const baseUrl = resolveSiteUrl(requestHost)

  return {
    rules: [
      {
        userAgent: '*',
        allow: '/',
        disallow: protectedPaths,
      },
    ],
    sitemap: `${baseUrl}/sitemap.xml`,
  }
}
