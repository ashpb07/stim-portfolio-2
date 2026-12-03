import { NextResponse, type NextRequest } from 'next/server'
import { ForbiddenError, requirePermission, UnauthorizedError } from '@/lib/auth/permissions'
import {
  createSignedCloudinaryUpload,
  signMediaRequestSchema,
  validateUploadPolicy,
} from '@/lib/media/cloudinary'

export async function POST(request: NextRequest) {
  try {
    await requirePermission('media:upload', request.headers)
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

  const parsed = signMediaRequestSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? 'Invalid upload parameters.' },
      { status: 400 }
    )
  }

  const policy = validateUploadPolicy(parsed.data)
  if (!policy.valid) {
    return NextResponse.json({ error: policy.error }, { status: 400 })
  }

  try {
    const signed = createSignedCloudinaryUpload({
      resourceType: parsed.data.resourceType,
      folder: policy.folder,
      allowedFormats: policy.allowedFormats,
    })
    return NextResponse.json(signed)
  } catch (err) {
    return NextResponse.json(
      {
        error: err instanceof Error ? err.message : 'Media storage is not configured.',
      },
      { status: 503 }
    )
  }
}
