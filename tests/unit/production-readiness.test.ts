import { afterEach, describe, expect, it, vi } from 'vitest'
import { extractDatabaseHost, assertSafeDatabaseCliExecution } from '@/db/cli-guard'
import { validateAuthEnv, validateCloudinaryEnv } from '@/lib/env'
import { ensureHttpsCloudinaryUrl, optimizeCloudinaryUrl } from '@/lib/media/urls'
import { buildCloudinaryPortraitSrcSet } from '@/lib/media/transforms'
import { isIndexingAllowed, resolveSiteUrl } from '@/lib/seo/indexing'

describe('Production readiness & Vercel configuration safeguards', () => {
  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it('normalizes Cloudinary http:// URLs to https:// across transforms and srcSet', () => {
    const httpUrl = 'http://res.cloudinary.com/h2etbhww/image/upload/v123/stim-portfolio/sample.png'
    expect(ensureHttpsCloudinaryUrl(httpUrl)).toBe(
      'https://res.cloudinary.com/h2etbhww/image/upload/v123/stim-portfolio/sample.png'
    )
    expect(optimizeCloudinaryUrl(httpUrl, { width: 400 })).toBe(
      'https://res.cloudinary.com/h2etbhww/image/upload/f_auto,q_auto,w_400,c_limit/v123/stim-portfolio/sample.png'
    )
    const srcset = buildCloudinaryPortraitSrcSet(httpUrl, 510)
    expect(srcset.isCloudinary).toBe(true)
    expect(srcset.src.startsWith('https://res.cloudinary.com/h2etbhww/')).toBe(true)
    expect(srcset.src2x.startsWith('https://res.cloudinary.com/h2etbhww/')).toBe(true)
  })

  it('blocks indexing by default, on preview, and on vercel.app hosts', () => {
    vi.stubEnv('ALLOW_INDEXING', '')
    vi.stubEnv('NEXT_PUBLIC_SITE_URL', 'https://stimsolutions.example')
    expect(isIndexingAllowed('stimsolutions.example')).toBe(false)

    vi.stubEnv('ALLOW_INDEXING', 'true')
    vi.stubEnv('VERCEL_ENV', 'preview')
    expect(isIndexingAllowed('stim-git-feat.vercel.app')).toBe(false)

    vi.stubEnv('VERCEL_ENV', 'production')
    expect(isIndexingAllowed('stim-portfolio.vercel.app')).toBe(false)
    expect(isIndexingAllowed('localhost:3000')).toBe(false)
    expect(isIndexingAllowed('stimsolutions.example')).toBe(true)
  })

  it('resolves Vercel preview URL ahead of production canonical URL', () => {
    vi.stubEnv('VERCEL_ENV', 'preview')
    vi.stubEnv('VERCEL_URL', 'stim-preview-abc.vercel.app')
    vi.stubEnv('NEXT_PUBLIC_SITE_URL', 'https://stimsolutions.example')
    expect(resolveSiteUrl()).toBe('https://stim-preview-abc.vercel.app')

    vi.stubEnv('VERCEL_ENV', 'production')
    expect(resolveSiteUrl()).toBe('https://stimsolutions.example')
  })

  it('extracts database hostname without exposing credentials and requires --confirm-production for non-dev targets', () => {
    const prodUrl =
      'postgresql://user:supersecret@ep-prod-123.ap-southeast-1.aws.neon.tech/neondb?sslmode=require'
    expect(extractDatabaseHost(prodUrl)).toBe('ep-prod-123.ap-southeast-1.aws.neon.tech')

    expect(() =>
      assertSafeDatabaseCliExecution('db:migrate', prodUrl, [], { NODE_ENV: 'production' })
    ).toThrow(/--confirm-production/)

    expect(() => assertSafeDatabaseCliExecution('db:seed', prodUrl, ['--production'], {})).toThrow(
      /--confirm-production/
    )

    expect(
      assertSafeDatabaseCliExecution('db:migrate', prodUrl, ['--confirm-production'], {
        NODE_ENV: 'production',
      })
    ).toBe('ep-prod-123.ap-southeast-1.aws.neon.tech')
  })

  it('validates required auth & cloudinary env vars and enforces CLOUDINARY_CLOUD_NAME in next.config', async () => {
    vi.stubEnv('CLOUDINARY_CLOUD_NAME', '')
    vi.stubEnv('CLOUDINARY_API_KEY', '')
    vi.stubEnv('CLOUDINARY_API_SECRET', '')
    expect(validateCloudinaryEnv().success).toBe(false)

    vi.stubEnv('BETTER_AUTH_SECRET', 'short')
    expect(validateAuthEnv().success).toBe(false)

    vi.resetModules()
    await expect(import('../../next.config')).rejects.toThrow(/CLOUDINARY_CLOUD_NAME/)

    vi.stubEnv('CLOUDINARY_CLOUD_NAME', 'h2etbhww')
    vi.resetModules()
    const mod = await import('../../next.config')
    expect(mod.default.poweredByHeader).toBe(false)
    expect(mod.default.reactStrictMode).toBe(true)
    expect(mod.default.images?.unoptimized).toBe(true)
    expect(mod.default.images?.remotePatterns).toContainEqual({
      protocol: 'https',
      hostname: 'res.cloudinary.com',
      pathname: '/h2etbhww/**',
    })
  })
})
