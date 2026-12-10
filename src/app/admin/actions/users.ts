'use server'

import { revalidatePath } from 'next/cache'
import { and, eq, isNull } from 'drizzle-orm'
import { z } from 'zod'
import { db, invitations, session as sessionTable, user as userTable, type UserRole } from '@/db'
import { createInvitation, resendInvitation, resolveInviteSiteUrl } from '@/lib/auth/invitations'
import { assertNotLastAdmin, requirePermission, writeAuditLog } from '@/lib/auth/permissions'
import { sanitizeEmailError } from '@/lib/email/resend'
import { inviteUserSchema } from '@/lib/validation/cms'
import type { ActionResult } from './content'

const uuidSchema = z.string().uuid()

export interface InviteActionData {
  inviteUrl: string
  emailStatus: 'sent' | 'failed' | 'skipped'
  emailError: string | null
}

export async function inviteUserAction(input: unknown): Promise<ActionResult<InviteActionData>> {
  try {
    const actor = await requirePermission('users:manage')
    const parsed = inviteUserSchema.safeParse(input)
    if (!parsed.success) {
      return { ok: false, error: parsed.error.issues[0]?.message ?? 'Invalid invitation input.' }
    }

    const siteUrl = resolveInviteSiteUrl()

    const { inviteUrl, emailResult } = await createInvitation({
      email: parsed.data.email,
      role: parsed.data.role,
      actor,
      siteUrl,
    })

    revalidatePath('/admin/users')
    return {
      ok: true,
      data: {
        inviteUrl,
        emailStatus: emailResult.status,
        emailError: sanitizeEmailError(emailResult.error),
      },
    }
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Failed to invite user.' }
  }
}

export async function resendInvitationAction(
  invitationId: string
): Promise<ActionResult<InviteActionData>> {
  try {
    const actor = await requirePermission('users:manage')
    if (!uuidSchema.safeParse(invitationId).success) {
      return { ok: false, error: 'Invalid invitation identifier.' }
    }

    const siteUrl = resolveInviteSiteUrl()
    const { inviteUrl, emailResult } = await resendInvitation({
      invitationId,
      actor,
      siteUrl,
    })

    revalidatePath('/admin/users')
    return {
      ok: true,
      data: {
        inviteUrl,
        emailStatus: emailResult.status,
        emailError: sanitizeEmailError(emailResult.error),
      },
    }
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Failed to resend invite.' }
  }
}

export async function revokeInvitationAction(invitationId: string): Promise<ActionResult> {
  try {
    const actor = await requirePermission('users:manage')
    if (!uuidSchema.safeParse(invitationId).success) {
      return { ok: false, error: 'Invalid invitation identifier.' }
    }
    const updated = await db
      .update(invitations)
      .set({ revokedAt: new Date() })
      .where(
        and(
          eq(invitations.id, invitationId),
          isNull(invitations.acceptedAt),
          isNull(invitations.revokedAt)
        )
      )
      .returning({ id: invitations.id })

    if (updated.length === 0) {
      return { ok: false, error: 'Invitation was already accepted or revoked.' }
    }

    await writeAuditLog({
      actor,
      action: 'user.invite.revoke',
      entityType: 'invitation',
      entityId: invitationId,
    })

    revalidatePath('/admin/users')
    return { ok: true }
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Failed to revoke invite.' }
  }
}

export async function updateUserRoleAction(
  targetUserId: string,
  nextRole: UserRole
): Promise<ActionResult> {
  try {
    const actor = await requirePermission('users:manage')
    if (nextRole !== 'admin' && nextRole !== 'editor') {
      return { ok: false, error: 'Invalid role.' }
    }

    await db.transaction(async (tx) => {
      if (nextRole !== 'admin') {
        await assertNotLastAdmin(tx, targetUserId)
      }
      await tx
        .update(userTable)
        .set({ role: nextRole, updatedAt: new Date() })
        .where(eq(userTable.id, targetUserId))
    })

    await writeAuditLog({
      actor,
      action: 'user.role.update',
      entityType: 'user',
      entityId: targetUserId,
      details: { role: nextRole },
    })

    revalidatePath('/admin/users')
    return { ok: true }
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Failed to update role.' }
  }
}

export async function toggleUserDisabledAction(
  targetUserId: string,
  disable: boolean
): Promise<ActionResult> {
  try {
    const actor = await requirePermission('users:manage')
    if (disable && targetUserId === actor.user.id) {
      return { ok: false, error: 'You cannot disable your own active account.' }
    }

    await db.transaction(async (tx) => {
      if (disable) {
        await assertNotLastAdmin(tx, targetUserId)
      }
      await tx
        .update(userTable)
        .set({
          disabled: disable,
          banned: disable,
          banReason: disable ? 'Disabled by administrator' : null,
          updatedAt: new Date(),
        })
        .where(eq(userTable.id, targetUserId))

      if (disable) {
        // Immediately revoke every session belonging to the disabled user
        await tx.delete(sessionTable).where(eq(sessionTable.userId, targetUserId))
      }
    })

    await writeAuditLog({
      actor,
      action: disable ? 'user.disable' : 'user.enable',
      entityType: 'user',
      entityId: targetUserId,
    })

    revalidatePath('/admin/users')
    return { ok: true }
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Failed to update user.' }
  }
}
