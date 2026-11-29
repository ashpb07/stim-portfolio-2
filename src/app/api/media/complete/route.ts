import { NextResponse, type NextRequest } from 'next/server'
import {
  ForbiddenError,
  requirePermission,
  UnauthorizedError,
  writeAuditLog,
} from '@/lib/auth/permissions'
import { completeMediaUploadSchema, verifyAndSaveUploadedMedia } from '@/lib/media/cloudinary'
import { getClientIp } from '@/lib/rate-limit'

export async function POST(request: NextRequest) {
  let actor
  try {
    actor = await requirePermission('media:upload', request.headers)
  } catch (err) {
    if (err instanceof UnauthorizedError) {
      return NextResponse.json({ error: err.message }, { status: 401 })
    }
    if (err instanceof ForbiddenError) {
      return NextResponse.json({ error: err.message }, { status: 403 })
    }
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 })
  }

  const parsed = completeMediaUploadSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? 'Invalid upload completion payload.' },
      { status: 400 }
    )
  }

  try {
    const saved = await verifyAndSaveUploadedMedia({
      publicId: parsed.data.publicId,
      resourceType: parsed.data.resourceType,
      altText: parsed.data.altText,
      caption: parsed.data.caption,
      captionsUrl: parsed.data.captionsUrl,
      uploadedById: actor.user.id,
    })

    await writeAuditLog({
      actor,
      action: 'media.upload',
      entityType: 'media',
      entityId: saved.id,
      details: {
        publicId: saved.publicId,
        resourceType: saved.resourceType,
        format: saved.format,
        bytes: saved.bytes,
      },
      ipAddress: getClientIp(request.headers),
    })

    return NextResponse.json({ media: saved }, { status: 201 })
  } catch (err) {
    return NextResponse.json(
      {
        error: err instanceof Error ? err.message : 'Uploaded file verification failed.',
      },
      { status: 400 }
    )
  }
}
