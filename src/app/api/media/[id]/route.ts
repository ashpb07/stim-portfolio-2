import { NextResponse, type NextRequest } from 'next/server'
import { eq } from 'drizzle-orm'
import { z } from 'zod'
import { db, media } from '@/db'
import {
  ForbiddenError,
  requirePermission,
  UnauthorizedError,
  writeAuditLog,
} from '@/lib/auth/permissions'
import { deleteMediaAssetById, getMediaUsageSummary } from '@/lib/media/cloudinary'
import { getClientIp } from '@/lib/rate-limit'
import { CACHE_TAGS, revalidatePublicContent } from '@/lib/services/public-content'

const uuidSchema = z.string().uuid()
const updateMediaSchema = z.object({
  altText: z.string().trim().max(240),
  caption: z.string().trim().max(400).nullable().optional(),
  captionsUrl: z
    .string()
    .trim()
    .max(500)
    .refine(
      (v) => v === '' || v.startsWith('https://') || v.startsWith('http://'),
      'Captions URL must be http(s).'
    )
    .nullable()
    .optional(),
})

function authErrorResponse(err: unknown) {
  if (err instanceof UnauthorizedError) {
    return NextResponse.json({ error: err.message }, { status: 401 })
  }
  if (err instanceof ForbiddenError) {
    return NextResponse.json({ error: err.message }, { status: 403 })
  }
  return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
}

export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    await requirePermission('media:read', request.headers)
  } catch (err) {
    return authErrorResponse(err)
  }

  const { id } = await params
  if (!uuidSchema.safeParse(id).success) {
    return NextResponse.json({ error: 'Invalid media ID.' }, { status: 400 })
  }

  const usages = await getMediaUsageSummary(id)
  return NextResponse.json({ usages })
}

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  let actor
  try {
    actor = await requirePermission('media:upload', request.headers)
  } catch (err) {
    return authErrorResponse(err)
  }

  const { id } = await params
  if (!uuidSchema.safeParse(id).success) {
    return NextResponse.json({ error: 'Invalid media ID.' }, { status: 400 })
  }

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body.' }, { status: 400 })
  }

  const parsed = updateMediaSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? 'Invalid metadata.' },
      { status: 400 }
    )
  }

  const updated = await db
    .update(media)
    .set({
      altText: parsed.data.altText,
      caption: parsed.data.caption ?? null,
      captionsUrl: parsed.data.captionsUrl ? parsed.data.captionsUrl : null,
      updatedAt: new Date(),
    })
    .where(eq(media.id, id))
    .returning()

  if (updated.length === 0) {
    return NextResponse.json({ error: 'Media asset not found.' }, { status: 404 })
  }

  revalidatePublicContent([CACHE_TAGS.ALL])

  await writeAuditLog({
    actor,
    action: 'media.update',
    entityType: 'media',
    entityId: id,
    details: { altText: parsed.data.altText },
    ipAddress: getClientIp(request.headers),
  })

  return NextResponse.json({ media: updated[0] })
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  let actor
  try {
    actor = await requirePermission('media:delete', request.headers)
  } catch (err) {
    return authErrorResponse(err)
  }

  const { id } = await params
  if (!uuidSchema.safeParse(id).success) {
    return NextResponse.json({ error: 'Invalid media ID.' }, { status: 400 })
  }

  try {
    const { deletedPublicId } = await deleteMediaAssetById(id)
    revalidatePublicContent([CACHE_TAGS.ALL])

    await writeAuditLog({
      actor,
      action: 'media.delete',
      entityType: 'media',
      entityId: id,
      details: { publicId: deletedPublicId },
      ipAddress: getClientIp(request.headers),
    })

    return NextResponse.json({ ok: true, deletedPublicId })
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to delete media.' },
      { status: 400 }
    )
  }
}
