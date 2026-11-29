'use server'

import { revalidatePath } from 'next/cache'
import { eq, max } from 'drizzle-orm'
import { db, projectMedia, projects, type ContentStatus } from '@/db'
import { swapSortOrder } from '@/lib/admin/reorder'
import { requirePermission, writeAuditLog } from '@/lib/auth/permissions'
import { CACHE_TAGS, revalidatePublicContent } from '@/lib/services/public-content'
import { projectInputSchema } from '@/lib/validation/cms'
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

      const validMedia = parsed.data.mediaAttachments.filter(
        (att) => Boolean(att.mediaId) || Boolean(att.fallbackUrl)
      )
      if (targetId && validMedia.length > 0) {
        await tx.insert(projectMedia).values(
          validMedia.map((att, index) => ({
            projectId: targetId!,
            mediaId: att.mediaId ?? null,
            fallbackUrl: att.fallbackUrl ? att.fallbackUrl : null,
            slot: att.slot,
            altText: att.altText,
            sortOrder: index,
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
