'use server'

import { revalidatePath } from 'next/cache'
import { eq, inArray, max, sql } from 'drizzle-orm'
import { db, media, projectMedia, projects, type ContentStatus } from '@/db'
import { swapSortOrder } from '@/lib/admin/reorder'
import { requirePermission, writeAuditLog } from '@/lib/auth/permissions'
import { CACHE_TAGS, revalidatePublicContent } from '@/lib/services/public-content'
import { MAX_PRODUCTS_COLLAGE_IMAGES, projectInputSchema } from '@/lib/validation/cms'
import type { ActionResult } from './content'

export async function saveProjectAction(input: unknown): Promise<ActionResult<{ id: string }>> {
  try {
    const actor = await requirePermission('content:write')
    const parsed = projectInputSchema.safeParse(input)
    if (!parsed.success) {
      return { ok: false, error: parsed.error.issues[0]?.message ?? 'Invalid project payload.' }
    }
    if (parsed.data.status === 'published') {
      await requirePermission('content:publish')
    }

    const now = new Date()
    let targetId = parsed.data.id ?? null

    await db.transaction(async (tx) => {
      const validMedia = parsed.data.mediaAttachments.filter(
        (att) => Boolean(att.mediaId) || Boolean(att.fallbackUrl)
      )
      const flaggedItems = validMedia.filter((att) => att.showInProductsCollage)

      if (flaggedItems.length > MAX_PRODUCTS_COLLAGE_IMAGES) {
        throw new Error(
          `At most ${MAX_PRODUCTS_COLLAGE_IMAGES} images can be flagged for the Products collage.`
        )
      }

      // Lock singleton row + existing flagged collage rows to prevent concurrent edits from exceeding 20
      await tx.execute(sql`SELECT id FROM site_settings WHERE id = 1 FOR UPDATE`)
      const lockedFlaggedRows = await tx
        .select({ id: projectMedia.id, projectId: projectMedia.projectId })
        .from(projectMedia)
        .where(eq(projectMedia.showInProductsCollage, true))
        .for('update')

      if (flaggedItems.length > 0) {
        const flaggedMediaIds = flaggedItems
          .map((att) => att.mediaId)
          .filter((id): id is string => Boolean(id))

        if (flaggedMediaIds.length !== flaggedItems.length) {
          throw new Error(
            'Only uploaded Cloudinary image assets from the Media Library can appear in the Products collage.'
          )
        }

        const mediaRows = await tx
          .select({ id: media.id, resourceType: media.resourceType })
          .from(media)
          .where(inArray(media.id, flaggedMediaIds))

        const mediaTypeById = new Map(mediaRows.map((m) => [m.id, m.resourceType]))
        for (const mId of flaggedMediaIds) {
          if (mediaTypeById.get(mId) !== 'image') {
            throw new Error(
              'Products collage slots support image assets only (videos or missing items are not allowed).'
            )
          }
        }

        const flaggedElsewhereCount = targetId
          ? lockedFlaggedRows.filter((r) => r.projectId !== targetId).length
          : lockedFlaggedRows.length

        if (flaggedElsewhereCount + flaggedItems.length > MAX_PRODUCTS_COLLAGE_IMAGES) {
          throw new Error(
            `Maximum of ${MAX_PRODUCTS_COLLAGE_IMAGES} images can be shown in the Products collage (${flaggedElsewhereCount} already selected on other projects).`
          )
        }
      }

      if (targetId) {
        await tx
          .update(projects)
          .set({
            slug: parsed.data.slug,
            numberLabel: parsed.data.numberLabel,
            category: parsed.data.category,
            title: parsed.data.title,
            summary: parsed.data.summary,
            description: parsed.data.description,
            clientName: parsed.data.clientName || null,
            projectUrl: parsed.data.projectUrl || null,
            deliverables: parsed.data.deliverables,
            featured: parsed.data.featured,
            status: parsed.data.status,
            publishedAt: parsed.data.status === 'published' ? now : null,
            updatedAt: now,
          })
          .where(eq(projects.id, targetId))

        await tx.delete(projectMedia).where(eq(projectMedia.projectId, targetId))
      } else {
        const maxRows = await tx.select({ maxSort: max(projects.sortOrder) }).from(projects)
        const nextSort = typeof maxRows[0]?.maxSort === 'number' ? maxRows[0].maxSort + 1 : 0

        const inserted = await tx
          .insert(projects)
          .values({
            slug: parsed.data.slug,
            numberLabel: parsed.data.numberLabel,
            category: parsed.data.category,
            title: parsed.data.title,
            summary: parsed.data.summary,
            description: parsed.data.description,
            clientName: parsed.data.clientName || null,
            projectUrl: parsed.data.projectUrl || null,
            deliverables: parsed.data.deliverables,
            featured: parsed.data.featured,
            status: parsed.data.status,
            sortOrder: nextSort,
            publishedAt: parsed.data.status === 'published' ? now : null,
          })
          .returning({ id: projects.id })
        targetId = inserted[0]?.id ?? null
      }

      if (targetId && validMedia.length > 0) {
        await tx.insert(projectMedia).values(
          validMedia.map((att, index) => ({
            projectId: targetId!,
            mediaId: att.mediaId ?? null,
            fallbackUrl: att.fallbackUrl ? att.fallbackUrl : null,
            slot: att.slot,
            altText: att.altText,
            sortOrder: index,
            showInProductsCollage: Boolean(att.showInProductsCollage),
            productsSortOrder: att.productsSortOrder ?? 0,
          }))
        )
      }
    })

    await writeAuditLog({
      actor,
      action: parsed.data.id ? 'project.update' : 'project.create',
      entityType: 'project',
      entityId: targetId,
      details: { slug: parsed.data.slug, status: parsed.data.status },
    })

    revalidatePublicContent([CACHE_TAGS.PROJECTS], parsed.data.slug)
    revalidatePath('/admin/projects')
    return { ok: true, data: targetId ? { id: targetId } : undefined }
  } catch (err) {
    if (err instanceof Error && err.message.includes('unique')) {
      return { ok: false, error: 'A project with that slug already exists.' }
    }
    return { ok: false, error: err instanceof Error ? err.message : 'Failed to save project.' }
  }
}

export async function setProjectStatusAction(
  id: string,
  slug: string,
  status: ContentStatus
): Promise<ActionResult> {
  try {
    const actor = await requirePermission(
      status === 'published' ? 'content:publish' : 'content:write'
    )
    const now = new Date()
    await db
      .update(projects)
      .set({
        status,
        publishedAt: status === 'published' ? now : null,
        updatedAt: now,
      })
      .where(eq(projects.id, id))

    await writeAuditLog({
      actor,
      action: `project.${status}`,
      entityType: 'project',
      entityId: id,
      details: { slug },
    })

    revalidatePublicContent([CACHE_TAGS.PROJECTS], slug)
    revalidatePath('/admin/projects')
    return { ok: true }
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Failed to update status.' }
  }
}

export async function deleteProjectAction(id: string, slug: string): Promise<ActionResult> {
  try {
    const actor = await requirePermission('content:delete')
    await db.delete(projects).where(eq(projects.id, id))
    await writeAuditLog({
      actor,
      action: 'project.delete',
      entityType: 'project',
      entityId: id,
      details: { slug },
    })
    revalidatePublicContent([CACHE_TAGS.PROJECTS], slug)
    revalidatePath('/admin/projects')
    return { ok: true }
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Failed to delete project.' }
  }
}

export async function reorderProjectAction(
  id: string,
  direction: 'up' | 'down'
): Promise<ActionResult> {
  try {
    const actor = await requirePermission('content:write')
    const swapped = await swapSortOrder(projects, id, direction)
    if (swapped) {
      await writeAuditLog({
        actor,
        action: 'project.reorder',
        entityType: 'project',
        entityId: id,
        details: { direction },
      })
      revalidatePublicContent([CACHE_TAGS.PROJECTS])
      revalidatePath('/admin/projects')
    }
    return { ok: true }
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Failed to reorder project.' }
  }
}
