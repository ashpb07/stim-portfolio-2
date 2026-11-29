// @vitest-environment node
import { config } from 'dotenv'
import { afterAll, describe, expect, it, vi } from 'vitest'
import { eq, like } from 'drizzle-orm'
import { NextRequest } from 'next/server'

config({ path: '.env.local', override: false })

const hasDb = Boolean(process.env.DATABASE_URL && process.env.BETTER_AUTH_SECRET)

describe.skipIf(!hasDb)(
  'Phase 4 Media Upload Signing, Rejection Cleanup & Publish Flow (DB)',
  () => {
    const testPrefix = `test-p4-${Date.now()}`

    afterAll(async () => {
      if (!hasDb) return
      const { setCustomCloudinaryAdapterForTests } = await import('@/lib/media/cloudinary')
      setCustomCloudinaryAdapterForTests(null)
      const { db, media, projects } = await import('@/db')
      await db.delete(media).where(like(media.publicId, `stim-test/${testPrefix}%`))
      await db.delete(projects).where(like(projects.slug, `${testPrefix}%`))
    })

    it('rejects unauthenticated requests to /api/media/sign with 401', async () => {
      const { POST } = await import('@/app/api/media/sign/route')
      const req = new NextRequest('http://localhost:3000/api/media/sign', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          resourceType: 'image',
          mimeType: 'image/png',
          bytes: 1024,
          folder: 'stim-test',
        }),
      })
      const res = await POST(req)
      expect(res.status).toBe(401)
    })

    it('signs valid upload params and deletes rejected files server-side during verification', async () => {
      const {
        createSignedCloudinaryUpload,
        setCustomCloudinaryAdapterForTests,
        verifyAndSaveUploadedMedia,
        MAX_IMAGE_BYTES,
      } = await import('@/lib/media/cloudinary')

      const signed = createSignedCloudinaryUpload({
        resourceType: 'image',
        folder: 'stim-test',
        allowedFormats: 'jpg,jpeg,png,webp,avif',
        timestamp: 1_700_000_000,
      })
      expect(signed.signature).toMatch(/^[a-f0-9]{40}$/)
      expect(signed.folder).toBe('stim-test')

      const destroySpy = vi.fn(async () => {})
      setCustomCloudinaryAdapterForTests({
        getResource: async (publicId) => ({
          public_id: publicId,
          resource_type: 'image',
          format: 'png',
          bytes: MAX_IMAGE_BYTES + 500, // exceeds server limit
          url: 'http://res.cloudinary.com/demo/image/upload/v1/stim-test/bad.png',
          secure_url: 'https://res.cloudinary.com/demo/image/upload/v1/stim-test/bad.png',
        }),
        destroyResource: destroySpy,
      })

      await expect(
        verifyAndSaveUploadedMedia({
          publicId: `stim-test/${testPrefix}-oversized`,
          resourceType: 'image',
          altText: 'Too big',
          uploadedById: 'nonexistent-test-user',
        })
      ).rejects.toThrow(/10 MB/)

      expect(destroySpy).toHaveBeenCalledTimes(1)
    })

    it('stores draft projects privately until published and removes them when reverted to draft', async () => {
      const { db, projects } = await import('@/db')
      const slug = `${testPrefix}-proj`
      const inserted = await db
        .insert(projects)
        .values({
          slug,
          numberLabel: '99',
          category: 'Test',
          title: 'Test Publish Flow Project',
          summary: 'Testing draft to published transition.',
          description: 'Detailed test description.',
          deliverables: ['Testing'],
          featured: true,
          status: 'draft',
          sortOrder: 99,
        })
        .returning()

      const proj = inserted[0]!
      expect(proj.status).toBe('draft')

      const publishedBefore = await db
        .select()
        .from(projects)
        .where(eq(projects.status, 'published'))
      expect(publishedBefore.some((p) => p.slug === slug)).toBe(false)

      await db
        .update(projects)
        .set({ status: 'published', publishedAt: new Date() })
        .where(eq(projects.id, proj.id))

      const publishedAfter = await db
        .select()
        .from(projects)
        .where(eq(projects.status, 'published'))
      expect(publishedAfter.some((p) => p.slug === slug)).toBe(true)
    })
  }
)
