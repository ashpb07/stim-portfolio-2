'use server'

import { revalidatePath } from 'next/cache'
import { eq } from 'drizzle-orm'
import { z } from 'zod'
import { db, leadNotes, leads, type LeadStatus } from '@/db'
import { requirePermission, writeAuditLog } from '@/lib/auth/permissions'
import { retryEmailDeliveryById } from '@/lib/leads/service'
import { leadNoteSchema, leadStatusSchema } from '@/lib/validation/leads'
import type { ActionResult } from './content'

const uuidSchema = z.string().uuid()

export async function updateLeadStatusAction(
  leadId: string,
  status: LeadStatus
): Promise<ActionResult> {
  try {
    const actor = await requirePermission('leads:write')
    if (!uuidSchema.safeParse(leadId).success) {
      return { ok: false, error: 'Invalid lead ID.' }
    }
    const parsed = leadStatusSchema.safeParse(status)
    if (!parsed.success) {
      return { ok: false, error: 'Invalid lead status.' }
    }

    await db
      .update(leads)
      .set({ status: parsed.data, updatedAt: new Date() })
      .where(eq(leads.id, leadId))

    await writeAuditLog({
      actor,
      action: 'lead.status.update',
      entityType: 'lead',
      entityId: leadId,
      details: { status: parsed.data },
    })

    revalidatePath('/admin/leads')
    return { ok: true }
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Failed to update status.' }
  }
}

export async function addLeadNoteAction(leadId: string, body: string): Promise<ActionResult> {
  try {
    const actor = await requirePermission('leads:write')
    const parsed = leadNoteSchema.safeParse({ leadId, body })
    if (!parsed.success) {
      return { ok: false, error: parsed.error.issues[0]?.message ?? 'Invalid note.' }
    }

    const inserted = await db
      .insert(leadNotes)
      .values({
        leadId: parsed.data.leadId,
        authorId: actor.user.id,
        body: parsed.data.body,
      })
      .returning({ id: leadNotes.id })

    await writeAuditLog({
      actor,
      action: 'lead.note.create',
      entityType: 'lead',
      entityId: leadId,
      details: { noteId: inserted[0]?.id },
    })

    revalidatePath('/admin/leads')
    return { ok: true }
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Failed to add note.' }
  }
}

export async function deleteLeadAction(leadId: string): Promise<ActionResult> {
  try {
    const actor = await requirePermission('leads:delete')
    if (!uuidSchema.safeParse(leadId).success) {
      return { ok: false, error: 'Invalid lead ID.' }
    }
    await db.delete(leads).where(eq(leads.id, leadId))

    await writeAuditLog({
      actor,
      action: 'lead.delete',
      entityType: 'lead',
      entityId: leadId,
    })

    revalidatePath('/admin/leads')
    return { ok: true }
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Failed to delete lead.' }
  }
}

export async function retryLeadEmailAction(
  deliveryId: string
): Promise<ActionResult<{ status: string; error: string | null }>> {
  try {
    const actor = await requirePermission('email:retry')
    if (!uuidSchema.safeParse(deliveryId).success) {
      return { ok: false, error: 'Invalid delivery ID.' }
    }
    const result = await retryEmailDeliveryById(deliveryId)

    await writeAuditLog({
      actor,
      action: 'email.retry',
      entityType: 'email_delivery',
      entityId: deliveryId,
      details: { status: result.status, error: result.error },
    })

    revalidatePath('/admin/leads')
    return {
      ok: true,
      data: {
        status: result.status,
        error: result.error,
      },
    }
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Retry failed.' }
  }
}
