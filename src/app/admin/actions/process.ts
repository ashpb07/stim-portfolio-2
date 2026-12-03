'use server'

import { revalidatePath } from 'next/cache'
import { eq, max } from 'drizzle-orm'
import { db, processSteps, type ContentStatus } from '@/db'
import { swapSortOrder } from '@/lib/admin/reorder'
import { requirePermission, writeAuditLog } from '@/lib/auth/permissions'
import { CACHE_TAGS, revalidatePublicContent } from '@/lib/services/public-content'
import { processStepInputSchema } from '@/lib/validation/cms'
import type { ActionResult } from './content'

export async function saveProcessStepAction(input: unknown): Promise<ActionResult> {
  try {
    const actor = await requirePermission('content:write')
    const parsed = processStepInputSchema.safeParse(input)
    if (!parsed.success) {
      return {
        ok: false,
        error: parsed.error.issues[0]?.message ?? 'Invalid timeline step data.',
      }
    }
    if (parsed.data.status === 'published') {
      await requirePermission('content:publish')
    }

    const now = new Date()
    let targetId = parsed.data.id ?? null

    if (targetId) {
      await db
        .update(processSteps)
        .set({
          title: parsed.data.title,
          phaseLabel: parsed.data.phaseLabel,
          weekStart: parsed.data.weekStart,
          weekEnd: parsed.data.weekEnd,
          icon: parsed.data.icon,
          status: parsed.data.status,
          updatedAt: now,
        })
        .where(eq(processSteps.id, targetId))

      await writeAuditLog({
        actor,
        action: 'process_step.update',
        entityType: 'process_step',
        entityId: targetId,
        details: {
          title: parsed.data.title,
          phaseLabel: parsed.data.phaseLabel,
          weekStart: parsed.data.weekStart,
          weekEnd: parsed.data.weekEnd,
          status: parsed.data.status,
        },
      })
    } else {
      const maxRows = await db.select({ maxSort: max(processSteps.sortOrder) }).from(processSteps)
      const currentMax = maxRows[0]?.maxSort
      const sortOrder = typeof currentMax === 'number' ? currentMax + 1 : 0

      const inserted = await db
        .insert(processSteps)
        .values({
          title: parsed.data.title,
          phaseLabel: parsed.data.phaseLabel,
          weekStart: parsed.data.weekStart,
          weekEnd: parsed.data.weekEnd,
          icon: parsed.data.icon,
          status: parsed.data.status,
          sortOrder,
        })
        .returning({ id: processSteps.id })

      targetId = inserted[0]?.id ?? null

      await writeAuditLog({
        actor,
        action: 'process_step.create',
        entityType: 'process_step',
        entityId: targetId,
        details: {
          title: parsed.data.title,
          phaseLabel: parsed.data.phaseLabel,
          weekStart: parsed.data.weekStart,
          weekEnd: parsed.data.weekEnd,
          status: parsed.data.status,
        },
      })
    }

    revalidatePublicContent([CACHE_TAGS.PROCESS])
    revalidatePath('/admin/process')
    return { ok: true }
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Failed to save process step.',
    }
  }
}

export async function setProcessStepStatusAction(
  id: string,
  status: ContentStatus
): Promise<ActionResult> {
  try {
    const actor = await requirePermission(
      status === 'published' ? 'content:publish' : 'content:write'
    )
    await db
      .update(processSteps)
      .set({ status, updatedAt: new Date() })
      .where(eq(processSteps.id, id))

    await writeAuditLog({
      actor,
      action: `process_step.${status}`,
      entityType: 'process_step',
      entityId: id,
    })

    revalidatePublicContent([CACHE_TAGS.PROCESS])
    revalidatePath('/admin/process')
    return { ok: true }
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Failed to update step status.',
    }
  }
}

export async function reorderProcessStepAction(
  id: string,
  direction: 'up' | 'down'
): Promise<ActionResult> {
  try {
    const actor = await requirePermission('content:write')
    const moved = await swapSortOrder(processSteps, id, direction)
    if (moved) {
      await writeAuditLog({
        actor,
        action: 'process_step.reorder',
        entityType: 'process_step',
        entityId: id,
        details: { direction },
      })
      revalidatePublicContent([CACHE_TAGS.PROCESS])
      revalidatePath('/admin/process')
    }
    return { ok: true }
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Failed to reorder step.',
    }
  }
}

export async function deleteProcessStepAction(id: string): Promise<ActionResult> {
  try {
    const actor = await requirePermission('content:delete')
    await db.delete(processSteps).where(eq(processSteps.id, id))
    await writeAuditLog({
      actor,
      action: 'process_step.delete',
      entityType: 'process_step',
      entityId: id,
    })
    revalidatePublicContent([CACHE_TAGS.PROCESS])
    revalidatePath('/admin/process')
    return { ok: true }
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Failed to delete step.',
    }
  }
}
