import { redirect } from 'next/navigation'
import { desc } from 'drizzle-orm'
import { v2 as cloudinary } from 'cloudinary'
import { db, media } from '@/db'
import { getOptionalSession, hasPermission } from '@/lib/auth/permissions'
import { getCloudinaryConfig } from '@/lib/media/cloudinary'
import MediaLibraryClient from '@/components/admin/MediaLibraryClient'

export const dynamic = 'force-dynamic'

async function checkCloudinaryStatus(): Promise<string | null> {
  try {
    getCloudinaryConfig()
    await cloudinary.api.ping()
    return null
  } catch (err) {
    if (err instanceof Error) return err.message
    if (typeof err === 'object' && err !== null && 'error' in err) {
      const inner = (err as { error?: { message?: string } }).error
      return inner?.message || 'Cloudinary ping failed.'
    }
    return 'Cloudinary credentials could not be verified.'
  }
}

export default async function AdminMediaPage() {
  const actor = await getOptionalSession()
  if (!actor) redirect('/login')
  if (!hasPermission(actor.user.role, 'media:read')) redirect('/admin')

  const [rows, cloudinaryError] = await Promise.all([
    db.select().from(media).orderBy(desc(media.createdAt)),
    checkCloudinaryStatus(),
  ])

  return (
    <div>
      <h1 className="display" style={{ fontSize: '2rem', marginBottom: 6 }}>
        Media Library
      </h1>
      <p style={{ color: 'rgba(255,255,255,0.58)', fontSize: 14, marginBottom: 24 }}>
        Upload images and videos directly to Cloudinary and manage alt text, captions, and usage.
      </p>
      <MediaLibraryClient initialItems={rows} cloudinaryError={cloudinaryError} />
    </div>
  )
}
