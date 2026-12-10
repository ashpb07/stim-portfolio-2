import { redirect } from 'next/navigation'
import { and, desc, eq, inArray } from 'drizzle-orm'
import { auditLogs, db, emailDeliveries, invitations, user as userTable } from '@/db'
import { getOptionalSession, hasPermission } from '@/lib/auth/permissions'
import { sanitizeEmailError } from '@/lib/email/resend'
import UsersAdminClient from '@/components/admin/UsersAdminClient'

export const dynamic = 'force-dynamic'

async function loadUsersAdminData() {
  const [users, invites] = await Promise.all([
    db.select().from(userTable).orderBy(desc(userTable.createdAt)),
    db.select().from(invitations).orderBy(desc(invitations.createdAt)).limit(50),
  ])

  const inviteIds = invites.map((i) => i.id)
  const inviteEmails = Array.from(new Set(invites.map((i) => i.email.toLowerCase())))

  const [auditRows, deliveryRows] = await Promise.all([
    inviteIds.length > 0
      ? db
          .select({
            entityId: auditLogs.entityId,
            details: auditLogs.details,
          })
          .from(auditLogs)
          .where(
            and(eq(auditLogs.entityType, 'invitation'), inArray(auditLogs.entityId, inviteIds))
          )
          .orderBy(desc(auditLogs.createdAt))
      : Promise.resolve([]),
    inviteEmails.length > 0
      ? db
          .select({
            id: emailDeliveries.id,
            recipientEmail: emailDeliveries.recipientEmail,
            status: emailDeliveries.status,
            errorMessage: emailDeliveries.errorMessage,
            createdAt: emailDeliveries.createdAt,
          })
          .from(emailDeliveries)
          .where(
            and(
              eq(emailDeliveries.kind, 'invitation'),
              inArray(emailDeliveries.recipientEmail, inviteEmails)
            )
          )
          .orderBy(desc(emailDeliveries.createdAt))
      : Promise.resolve([]),
  ])

  const deliveryById = new Map(deliveryRows.map((d) => [d.id, d]))
  const latestDeliveryIdByInvite = new Map<string, string>()
  for (const audit of auditRows) {
    if (!audit.entityId || latestDeliveryIdByInvite.has(audit.entityId)) continue
    const rawDeliveryId = audit.details?.deliveryId
    if (typeof rawDeliveryId === 'string' && rawDeliveryId.length > 0) {
      latestDeliveryIdByInvite.set(audit.entityId, rawDeliveryId)
    }
  }

  const nowMs = Date.now()
  return {
    users: users.map((u) => ({
      id: u.id,
      name: u.name,
      email: u.email,
      role: u.role,
      disabled: u.disabled,
      createdAt: u.createdAt.toISOString(),
    })),
    invitations: invites.map((i) => {
      const linkedDeliveryId = latestDeliveryIdByInvite.get(i.id)
      let matchedDelivery = linkedDeliveryId ? deliveryById.get(linkedDeliveryId) : undefined

      if (!matchedDelivery) {
        const invCreatedMs = i.createdAt.getTime()
        const emailLower = i.email.toLowerCase()
        // Fallback for older rows before deliveryId was recorded in audit_logs
        matchedDelivery = deliveryRows.find(
          (d) =>
            d.recipientEmail.toLowerCase() === emailLower &&
            Math.abs(d.createdAt.getTime() - invCreatedMs) <= 60_000
        )
      }

      return {
        id: i.id,
        email: i.email,
        role: i.role,
        createdAt: i.createdAt.toISOString(),
        expiresAt: i.expiresAt.toISOString(),
        expired: i.expiresAt.getTime() < nowMs,
        acceptedAt: i.acceptedAt ? i.acceptedAt.toISOString() : null,
        revokedAt: i.revokedAt ? i.revokedAt.toISOString() : null,
        emailDeliveryStatus: matchedDelivery?.status ?? null,
        emailDeliveryError: sanitizeEmailError(matchedDelivery?.errorMessage),
      }
    }),
  }
}

export default async function AdminUsersPage() {
  const actor = await getOptionalSession()
  if (!actor) redirect('/login')
  if (!hasPermission(actor.user.role, 'users:manage')) redirect('/admin')

  const data = await loadUsersAdminData()

  return (
    <UsersAdminClient
      currentUserId={actor.user.id}
      users={data.users}
      invitations={data.invitations}
    />
  )
}
