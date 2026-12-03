import { describe, expect, it } from 'vitest'
import {
  ALLOWED_IMAGE_FORMATS,
  ALLOWED_VIDEO_FORMATS,
  MAX_IMAGE_BYTES,
  MAX_VIDEO_BYTES,
  isVerifiedResourceWithinPolicy,
  validateUploadPolicy,
} from '@/lib/media/cloudinary'

describe('Cloudinary upload signing & verification policy', () => {
  it('accepts valid image formats up to 10 MB and rejects oversized or invalid images', () => {
    for (const mime of ['image/jpeg', 'image/png', 'image/webp', 'image/avif']) {
      const ok = validateUploadPolicy({
        resourceType: 'image',
        mimeType: mime,
        bytes: 1024 * 1024,
      })
      expect(ok.valid).toBe(true)
      if (ok.valid) {
        expect(ok.allowedFormats).toBe(ALLOWED_IMAGE_FORMATS.join(','))
      }
    }

    const tooBig = validateUploadPolicy({
      resourceType: 'image',
      mimeType: 'image/png',
      bytes: MAX_IMAGE_BYTES + 1,
    })
    expect(tooBig.valid).toBe(false)

    const badMime = validateUploadPolicy({
      resourceType: 'image',
      mimeType: 'image/svg+xml',
      bytes: 1024,
    })
    expect(badMime.valid).toBe(false)
  })

  it('accepts valid video formats up to 100 MB and rejects oversized or invalid videos', () => {
    for (const mime of ['video/mp4', 'video/quicktime', 'video/webm']) {
      const ok = validateUploadPolicy({
        resourceType: 'video',
        mimeType: mime,
        bytes: 50 * 1024 * 1024,
      })
      expect(ok.valid).toBe(true)
      if (ok.valid) {
        expect(ok.allowedFormats).toBe(ALLOWED_VIDEO_FORMATS.join(','))
      }
    }

    const tooBig = validateUploadPolicy({
      resourceType: 'video',
      mimeType: 'video/mp4',
      bytes: MAX_VIDEO_BYTES + 1,
    })
    expect(tooBig.valid).toBe(false)

    const badFolder = validateUploadPolicy({
      resourceType: 'image',
      mimeType: 'image/png',
      bytes: 1024,
      folder: 'arbitrary-folder',
    })
    expect(badFolder.valid).toBe(false)
  })

  it('rejects remote resources outside folder, format, or size policy', () => {
    expect(
      isVerifiedResourceWithinPolicy(
        {
          public_id: 'stim-test/sample',
          resource_type: 'image',
          format: 'webp',
          bytes: 500_000,
          url: 'http://res.cloudinary.com/demo/image/upload/v1/stim-test/sample.webp',
          secure_url: 'https://res.cloudinary.com/demo/image/upload/v1/stim-test/sample.webp',
        },
        'image'
      ).valid
    ).toBe(true)

    expect(
      isVerifiedResourceWithinPolicy(
        {
          public_id: 'other-folder/sample',
          resource_type: 'image',
          format: 'png',
          bytes: 500_000,
          url: 'http://example.com/a.png',
          secure_url: 'https://example.com/a.png',
        },
        'image'
      ).valid
    ).toBe(false)

    expect(
      isVerifiedResourceWithinPolicy(
        {
          public_id: 'stim-test/huge',
          resource_type: 'image',
          format: 'png',
          bytes: MAX_IMAGE_BYTES + 100,
          url: 'http://example.com/a.png',
          secure_url: 'https://example.com/a.png',
        },
        'image'
      ).valid
    ).toBe(false)
  })
})
