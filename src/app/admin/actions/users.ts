'use server'

import { revalidatePath } from 'next/cache'
import { eq } from 'drizzle-orm'
import { db, invitations, session as sessionTable, user as userTable, type UserRole } from '@/db'
import { createInvitation } from '@/lib/auth/invitations'
import { assertNotLastAdmin, requirePermission, writeAuditLog } from '@/lib/auth/permissions'
import { inviteUserSchema } from '@/lib/validation/cms'
import type { ActionResult } from './content'

export async function inviteUserAction(
  input: unknown
): Promise<ActionResult<{ inviteUrl: string; emailStatus: string; emailError: string | null }>> {
  try {
    const actor = await requirePermission('users:manage')
    const parsed = inviteUserSchema.safeParse(input)
    if (!parsed.success) {
      return { ok: false, error: parsed.error.issues[0]?.message ?? 'Invalid invitation input.' }
    }

    const siteUrl =
      process.env.NEXT_PUBLIC_SITE_URL?.trim() ||
      process.env.BETTER_AUTH_URL?.trim() ||
      (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : 'http://localhost:3000')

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
        emailError: emailResult.error,
      },
    }
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Failed to invite user.' }
  }
}

export async function revokeInvitationAction(invitationId: string): Promise<ActionResult> {
  try {
    const actor = await requirePermission('users:manage')
    await db
      .update(invitations)
      .set({ revokedAt: new Date() })
      .where(eq(invitations.id, invitationId))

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
