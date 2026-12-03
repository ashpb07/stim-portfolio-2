import { redirect } from 'next/navigation'
import { desc } from 'drizzle-orm'
import { db, invitations, user as userTable } from '@/db'
import { getOptionalSession, hasPermission } from '@/lib/auth/permissions'
import UsersAdminClient from '@/components/admin/UsersAdminClient'

export const dynamic = 'force-dynamic'

async function loadUsersAdminData() {
  const [users, invites] = await Promise.all([
    db.select().from(userTable).orderBy(desc(userTable.createdAt)),
    db.select().from(invitations).orderBy(desc(invitations.createdAt)).limit(50),
  ])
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
    invitations: invites.map((i) => ({
      id: i.id,
      email: i.email,
      role: i.role,
      expiresAt: i.expiresAt.toISOString(),
      expired: i.expiresAt.getTime() < nowMs,
      acceptedAt: i.acceptedAt ? i.acceptedAt.toISOString() : null,
      revokedAt: i.revokedAt ? i.revokedAt.toISOString() : null,
    })),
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
