import { headers } from 'next/headers'
import { and, count, eq, ne } from 'drizzle-orm'
import {
  auditLogs,
  db,
  isDatabaseConfigured,
  user as userTable,
  type AppDatabase,
  type UserRole,
} from '@/db'
import { getAuth } from './auth'

export type Permission =
  | 'content:read'
  | 'content:write'
  | 'content:publish'
  | 'content:delete'
  | 'media:read'
  | 'media:upload'
  | 'media:delete'
  | 'leads:read'
  | 'leads:write'
  | 'leads:delete'
  | 'leads:export'
  | 'email:retry'
  | 'settings:write'
  | 'users:manage'
  | 'audit:read'

const EDITOR_PERMISSIONS: ReadonlySet<Permission> = new Set<Permission>([
  'content:read',
  'content:write',
  'content:publish',
  'content:delete',
  'media:read',
  'media:upload',
  'media:delete',
  'leads:read',
  'leads:write',
  'leads:export',
  'email:retry',
])

const ADMIN_PERMISSIONS: ReadonlySet<Permission> = new Set<Permission>([
  ...EDITOR_PERMISSIONS,
  'leads:delete',
  'settings:write',
  'users:manage',
  'audit:read',
])

export const ROLE_PERMISSIONS: Record<UserRole, ReadonlySet<Permission>> = {
  admin: ADMIN_PERMISSIONS,
  editor: EDITOR_PERMISSIONS,
}

export class UnauthorizedError extends Error {
  readonly status = 401
  constructor(message = 'Authentication required.') {
    super(message)
    this.name = 'UnauthorizedError'
  }
}

export class ForbiddenError extends Error {
  readonly status = 403
  constructor(message = 'You do not have permission to perform this action.') {
    super(message)
    this.name = 'ForbiddenError'
  }
}

export class LastAdminError extends Error {
  readonly status = 409
  constructor(message = 'Cannot remove or disable the last active administrator.') {
    super(message)
    this.name = 'LastAdminError'
  }
}

export function hasPermission(role: string | null | undefined, permission: Permission): boolean {
  if (role !== 'admin' && role !== 'editor') {
    return false
  }
  return ROLE_PERMISSIONS[role].has(permission)
}

export interface AuthenticatedActor {
  user: {
    id: string
    name: string
    email: string
    role: UserRole
  }
  sessionId: string
}

export async function getOptionalSession(reqHeaders?: Headers): Promise<AuthenticatedActor | null> {
  if (!isDatabaseConfigured() || !process.env.BETTER_AUTH_SECRET?.trim()) {
    return null
  }
  try {
    const hdrs = reqHeaders ?? (await headers())
    const result = await getAuth().api.getSession({ headers: hdrs })
    if (!result?.user || !result?.session) {
      return null
    }

    const dbUsers = await db
      .select({
        id: userTable.id,
        name: userTable.name,
        email: userTable.email,
        role: userTable.role,
        disabled: userTable.disabled,
        banned: userTable.banned,
      })
      .from(userTable)
      .where(eq(userTable.id, result.user.id))
      .limit(1)

    const dbUser = dbUsers[0]
    if (!dbUser || dbUser.disabled || dbUser.banned) {
      return null
    }

    return {
      user: {
        id: dbUser.id,
        name: dbUser.name,
        email: dbUser.email,
        role: dbUser.role,
      },
      sessionId: result.session.id,
    }
  } catch {
    return null
  }
}

export async function requireSession(reqHeaders?: Headers): Promise<AuthenticatedActor> {
  const actor = await getOptionalSession(reqHeaders)
  if (!actor) {
    throw new UnauthorizedError()
  }
  return actor
}

export async function requirePermission(
  permission: Permission,
  reqHeaders?: Headers
): Promise<AuthenticatedActor> {
  const actor = await requireSession(reqHeaders)
  if (!hasPermission(actor.user.role, permission)) {
    throw new ForbiddenError()
  }
  return actor
}

type DbExecutor = Pick<AppDatabase, 'select' | 'insert' | 'update' | 'delete'>

export async function assertNotLastAdmin(
  executor: DbExecutor,
  targetUserId: string
): Promise<void> {
  const rows = await executor
    .select({ value: count() })
    .from(userTable)
    .where(
      and(
        eq(userTable.role, 'admin'),
        eq(userTable.disabled, false),
        eq(userTable.banned, false),
        ne(userTable.id, targetUserId)
      )
    )
  const remainingAdmins = rows[0]?.value ?? 0
  if (remainingAdmins < 1) {
    throw new LastAdminError()
  }
}

export async function writeAuditLog(input: {
  actor?: AuthenticatedActor | null
  action: string
  entityType: string
  entityId?: string | null
  details?: Record<string, unknown>
  ipAddress?: string | null
}): Promise<void> {
  if (!isDatabaseConfigured()) return
  await db.insert(auditLogs).values({
    actorId: input.actor?.user.id ?? null,
    actorEmail: input.actor?.user.email ?? null,
    action: input.action,
    entityType: input.entityType,
    entityId: input.entityId ?? null,
    details: input.details ?? {},
    ipAddress: input.ipAddress ?? null,
  })
}
