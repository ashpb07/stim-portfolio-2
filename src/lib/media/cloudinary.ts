import { v2 as cloudinary } from 'cloudinary'
import { eq } from 'drizzle-orm'
import { z } from 'zod'
import { ensureHttpsCloudinaryUrl } from '@/lib/media/urls'
import {
  db,
  media,
  projectMedia,
  serviceMedia,
  services,
  siteSettings,
  teamMembers,
  testimonials,
  type DecorativeImagesConfig,
  type MarqueeMediaItem,
  type MediaResourceType,
} from '@/db'

export const MAX_IMAGE_BYTES = 10 * 1024 * 1024 // 10 MB
export const MAX_VIDEO_BYTES = 100 * 1024 * 1024 // 100 MB
export const MAX_RAW_BYTES = 2 * 1024 * 1024 // 2 MB (captions)

export const ALLOWED_IMAGE_FORMATS = ['jpg', 'jpeg', 'png', 'webp', 'avif'] as const
export const ALLOWED_VIDEO_FORMATS = ['mp4', 'mov', 'webm'] as const
export const ALLOWED_RAW_FORMATS = ['vtt', 'srt'] as const

export const ALLOWED_IMAGE_MIMES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/avif'])
export const ALLOWED_VIDEO_MIMES = new Set(['video/mp4', 'video/quicktime', 'video/webm'])
export const ALLOWED_RAW_MIMES = new Set(['text/vtt', 'text/plain', 'application/x-subrip'])

export const DEFAULT_MEDIA_FOLDER = 'stim-portfolio'
export const ALLOWED_MEDIA_FOLDERS = new Set([DEFAULT_MEDIA_FOLDER, 'stim-test'])

export const signMediaRequestSchema = z.object({
  resourceType: z.enum(['image', 'video', 'raw']),
  mimeType: z.string().trim().min(1).max(120),
  bytes: z.number().int().positive(),
  folder: z.string().trim().optional(),
})

export const completeMediaUploadSchema = z.object({
  publicId: z.string().trim().min(3).max(255),
  resourceType: z.enum(['image', 'video', 'raw']),
  altText: z.string().trim().max(240).default(''),
  caption: z.string().trim().max(400).optional(),
  captionsUrl: z.string().trim().max(500).optional(),
})

export interface CloudinaryConfigValues {
  cloudName: string
  apiKey: string
  apiSecret: string
}

export function getCloudinaryConfig(): CloudinaryConfigValues {
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME?.trim() || ''
  const apiKey = process.env.CLOUDINARY_API_KEY?.trim() || ''
  const apiSecret = process.env.CLOUDINARY_API_SECRET?.trim() || ''

  if (!cloudName || !apiKey || !apiSecret) {
    throw new Error('Cloudinary environment variables are not configured.')
  }

  cloudinary.config({
    cloud_name: cloudName,
    api_key: apiKey,
    api_secret: apiSecret,
    secure: true,
  })

  return { cloudName, apiKey, apiSecret }
}

export function validateUploadPolicy(input: {
  resourceType: MediaResourceType
  mimeType: string
  bytes: number
  folder?: string
}): { valid: true; folder: string; allowedFormats: string } | { valid: false; error: string } {
  const folder = input.folder?.trim() || DEFAULT_MEDIA_FOLDER
  if (!ALLOWED_MEDIA_FOLDERS.has(folder)) {
    return { valid: false, error: 'Upload folder is not permitted.' }
  }

  const mime = input.mimeType.toLowerCase()

  if (input.resourceType === 'image') {
    if (!ALLOWED_IMAGE_MIMES.has(mime)) {
      return { valid: false, error: 'Images must be JPG, PNG, WebP, or AVIF.' }
    }
    if (input.bytes > MAX_IMAGE_BYTES) {
      return { valid: false, error: 'Images must be 10 MB or smaller.' }
    }
    return { valid: true, folder, allowedFormats: ALLOWED_IMAGE_FORMATS.join(',') }
  }

  if (input.resourceType === 'video') {
    if (!ALLOWED_VIDEO_MIMES.has(mime)) {
      return { valid: false, error: 'Videos must be MP4, MOV, or WebM.' }
    }
    if (input.bytes > MAX_VIDEO_BYTES) {
      return { valid: false, error: 'Videos must be 100 MB or smaller.' }
    }
    return { valid: true, folder, allowedFormats: ALLOWED_VIDEO_FORMATS.join(',') }
  }

  if (!ALLOWED_RAW_MIMES.has(mime)) {
    return { valid: false, error: 'Caption files must be WebVTT (.vtt) or SubRip (.srt).' }
  }
  if (input.bytes > MAX_RAW_BYTES) {
    return { valid: false, error: 'Caption files must be 2 MB or smaller.' }
  }
  return { valid: true, folder, allowedFormats: ALLOWED_RAW_FORMATS.join(',') }
}

export interface SignedUploadPayload {
  cloudName: string
  apiKey: string
  timestamp: number
  signature: string
  folder: string
  allowedFormats: string
  resourceType: MediaResourceType
}

export function createSignedCloudinaryUpload(input: {
  resourceType: MediaResourceType
  folder: string
  allowedFormats: string
  timestamp?: number
}): SignedUploadPayload {
  const { cloudName, apiKey, apiSecret } = getCloudinaryConfig()
  const timestamp = input.timestamp ?? Math.floor(Date.now() / 1000)

  const paramsToSign: Record<string, string | number> = {
    allowed_formats: input.allowedFormats,
    folder: input.folder,
    timestamp,
  }

  const signature = cloudinary.utils.api_sign_request(paramsToSign, apiSecret)

  return {
    cloudName,
    apiKey,
    timestamp,
    signature,
    folder: input.folder,
    allowedFormats: input.allowedFormats,
    resourceType: input.resourceType,
  }
}

export interface VerifiedRemoteResource {
  public_id: string
  resource_type: string
  format: string
  bytes: number
  width?: number
  height?: number
  duration?: number
  url: string
  secure_url: string
  asset_folder?: string
}

export interface CloudinaryAdminAdapter {
  getResource: (
    publicId: string,
    resourceType: MediaResourceType
  ) => Promise<VerifiedRemoteResource>
  destroyResource: (publicId: string, resourceType: MediaResourceType) => Promise<void>
}

let customCloudinaryAdapter: CloudinaryAdminAdapter | null = null

export function setCustomCloudinaryAdapterForTests(adapter: CloudinaryAdminAdapter | null): void {
  customCloudinaryAdapter = adapter
}

function getAdminAdapter(): CloudinaryAdminAdapter {
  if (customCloudinaryAdapter) {
    return customCloudinaryAdapter
  }
  getCloudinaryConfig()
  return {
    getResource: async (publicId, resourceType) => {
      const result = (await cloudinary.api.resource(publicId, {
        resource_type: resourceType,
      })) as VerifiedRemoteResource
      return result
    },
    destroyResource: async (publicId, resourceType) => {
      await cloudinary.uploader.destroy(publicId, {
        resource_type: resourceType,
        invalidate: true,
      })
    },
  }
}

export function isVerifiedResourceWithinPolicy(
  resource: VerifiedRemoteResource,
  expectedType: MediaResourceType
): { valid: true } | { valid: false; reason: string } {
  const folderPrefix = Array.from(ALLOWED_MEDIA_FOLDERS).some(
    (folder) => resource.public_id.startsWith(`${folder}/`) || resource.asset_folder === folder
  )
  if (!folderPrefix) {
    return { valid: false, reason: 'Uploaded asset is outside allowed media folders.' }
  }

  const fmt = (resource.format || '').toLowerCase()
  if (expectedType === 'image') {
    if (!(ALLOWED_IMAGE_FORMATS as readonly string[]).includes(fmt)) {
      return { valid: false, reason: `Image format "${fmt}" is not allowed.` }
    }
    if (resource.bytes > MAX_IMAGE_BYTES) {
      return { valid: false, reason: 'Uploaded image exceeds the 10 MB limit.' }
    }
    return { valid: true }
  }

  if (expectedType === 'video') {
    if (!(ALLOWED_VIDEO_FORMATS as readonly string[]).includes(fmt)) {
      return { valid: false, reason: `Video format "${fmt}" is not allowed.` }
    }
    if (resource.bytes > MAX_VIDEO_BYTES) {
      return { valid: false, reason: 'Uploaded video exceeds the 100 MB limit.' }
    }
    return { valid: true }
  }

  const ext = resource.public_id.split('.').pop()?.toLowerCase() || fmt
  if (!(ALLOWED_RAW_FORMATS as readonly string[]).includes(ext)) {
    return { valid: false, reason: `Caption format "${ext}" is not allowed.` }
  }
  if (resource.bytes > MAX_RAW_BYTES) {
    return { valid: false, reason: 'Uploaded caption file exceeds the 2 MB limit.' }
  }
  return { valid: true }
}

export function deriveVideoPosterUrl(secureUrl: string): string | null {
  const safeUrl = ensureHttpsCloudinaryUrl(secureUrl)
  if (!safeUrl.includes('/video/upload/')) return null
  return safeUrl
    .replace('/video/upload/', '/video/upload/so_0,f_jpg,q_auto/')
    .replace(/\.[a-z0-9]+$/i, '.jpg')
}

export async function verifyAndSaveUploadedMedia(input: {
  publicId: string
  resourceType: MediaResourceType
  altText: string
  caption?: string
  captionsUrl?: string
  uploadedById: string
}) {
  const adapter = getAdminAdapter()
  const remote = await adapter.getResource(input.publicId, input.resourceType)
  const policyCheck = isVerifiedResourceWithinPolicy(remote, input.resourceType)

  if (!policyCheck.valid) {
    // Reject and remove unapproved file from Cloudinary immediately
    try {
      await adapter.destroyResource(remote.public_id, input.resourceType)
    } catch {
      // Best-effort cleanup
    }
    throw new Error(policyCheck.reason)
  }

  const folder = remote.public_id.split('/')[0] || DEFAULT_MEDIA_FOLDER
  const normalizedSecureUrl = ensureHttpsCloudinaryUrl(remote.secure_url || remote.url).replace(
    /^http:\/\//i,
    'https://'
  )
  const posterUrl =
    input.resourceType === 'video' ? deriveVideoPosterUrl(normalizedSecureUrl) : null

  const inserted = await db
    .insert(media)
    .values({
      publicId: remote.public_id,
      url: normalizedSecureUrl,
      secureUrl: normalizedSecureUrl,
      resourceType: input.resourceType,
      format: remote.format || 'raw',
      bytes: remote.bytes,
      width: remote.width ?? null,
      height: remote.height ?? null,
      duration: remote.duration ?? null,
      posterUrl,
      altText: input.altText,
      caption: input.caption ?? null,
      captionsUrl: input.captionsUrl ?? null,
      folder,
      uploadedById: input.uploadedById,
    })
    .returning()

  return inserted[0]!
}

export async function getMediaUsageSummary(mediaId: string): Promise<string[]> {
  const usages: string[] = []

  const [pmRefs, smRefs, teamRefs, testimonialRefs, settingsRows] = await Promise.all([
    db
      .select({ projectId: projectMedia.projectId, slot: projectMedia.slot })
      .from(projectMedia)
      .where(eq(projectMedia.mediaId, mediaId)),
    db
      .select({ serviceName: services.name })
      .from(serviceMedia)
      .innerJoin(services, eq(serviceMedia.serviceId, services.id))
      .where(eq(serviceMedia.mediaId, mediaId)),
    db
      .select({ name: teamMembers.name })
      .from(teamMembers)
      .where(eq(teamMembers.avatarMediaId, mediaId)),
    db
      .select({ authorName: testimonials.authorName })
      .from(testimonials)
      .where(eq(testimonials.avatarMediaId, mediaId)),
    db.select().from(siteSettings).where(eq(siteSettings.id, 1)).limit(1),
  ])

  for (const pm of pmRefs) {
    usages.push(`Project attachment (${pm.slot})`)
  }
  for (const sm of smRefs) {
    usages.push(`Service preview image: ${sm.serviceName}`)
  }
  for (const tm of teamRefs) {
    usages.push(`Team member avatar: ${tm.name}`)
  }
  for (const ts of testimonialRefs) {
    usages.push(`Testimonial avatar: ${ts.authorName}`)
  }

  const settings = settingsRows[0]
  if (settings) {
    if (settings.ogImageMediaId === mediaId) {
      usages.push('Site Settings: Open Graph image')
    }
    const marquee = (settings.marqueeMedia ?? []) as MarqueeMediaItem[]
    if (marquee.some((item) => item.mediaId === mediaId)) {
      usages.push('Site Settings: Marquee showcase tile')
    }
    const dec = (settings.decorativeImages ?? {}) as DecorativeImagesConfig
    for (const key of ['moon', 'p59', 'lego', 'grp'] as const) {
      if (dec[key]?.mediaId === mediaId) {
        usages.push(`Site Settings: About decorative image (${key})`)
      }
    }
  }

  return usages
}

export async function deleteMediaAssetById(mediaId: string): Promise<{ deletedPublicId: string }> {
  const rows = await db.select().from(media).where(eq(media.id, mediaId)).limit(1)
  const target = rows[0]
  if (!target) {
    throw new Error('Media asset not found.')
  }

  const adapter = getAdminAdapter()
  await adapter.destroyResource(target.publicId, target.resourceType)

  await db.transaction(async (tx) => {
    const settingsRows = await tx.select().from(siteSettings).where(eq(siteSettings.id, 1)).limit(1)
    const settings = settingsRows[0]
    if (settings) {
      const marquee = ((settings.marqueeMedia ?? []) as MarqueeMediaItem[]).map((item) =>
        item.mediaId === mediaId ? { ...item, mediaId: null } : item
      )
      const dec = { ...(settings.decorativeImages ?? {}) } as DecorativeImagesConfig
      for (const key of ['moon', 'p59', 'lego', 'grp'] as const) {
        const entry = dec[key]
        if (entry?.mediaId === mediaId) {
          dec[key] = { ...entry, mediaId: null }
        }
      }
      await tx
        .update(siteSettings)
        .set({
          marqueeMedia: marquee,
          decorativeImages: dec,
          ogImageMediaId: settings.ogImageMediaId === mediaId ? null : settings.ogImageMediaId,
          updatedAt: new Date(),
        })
        .where(eq(siteSettings.id, 1))
    }

    await tx.delete(media).where(eq(media.id, mediaId))
  })

  return { deletedPublicId: target.publicId }
}
