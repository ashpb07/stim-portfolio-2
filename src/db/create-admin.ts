import crypto from 'node:crypto'
import { config } from 'dotenv'
import { neonConfig, Pool } from '@neondatabase/serverless'
import { drizzle } from 'drizzle-orm/neon-serverless'
import { and, eq } from 'drizzle-orm'
import { hashPassword } from 'better-auth/crypto'
import ws from 'ws'
import { assertSafeDatabaseCliExecution } from './cli-guard'
import * as schema from './schema'

config({ path: '.env.local', override: false })

if (typeof WebSocket === 'undefined') {
  neonConfig.webSocketConstructor = ws
}

export async function createFirstAdmin(options?: {
  databaseUrl?: string
  name?: string
  email?: string
  password?: string
}) {
  const url = options?.databaseUrl || process.env.DATABASE_URL
  const name = (options?.name || process.env.ADMIN_NAME || '').trim()
  const email = (options?.email || process.env.ADMIN_EMAIL || '').trim().toLowerCase()
  const password = options?.password || process.env.ADMIN_PASSWORD || ''

  if (!url) {
    throw new Error('DATABASE_URL is required.')
  }
  if (!name || !email || !password) {
    throw new Error('ADMIN_NAME, ADMIN_EMAIL, and ADMIN_PASSWORD must be set.')
  }
  if (password.length < 8) {
    throw new Error('ADMIN_PASSWORD must be at least 8 characters long.')
  }

  const pool = new Pool({ connectionString: url })
  const db = drizzle({ client: pool, schema })

  try {
    const passwordHash = await hashPassword(password)
    const now = new Date()

    const outcome = await db.transaction(async (tx) => {
      const existing = await tx
        .select()
        .from(schema.user)
        .where(eq(schema.user.email, email))
        .limit(1)

      const existingUser = existing[0]
      if (existingUser) {
        await tx
          .update(schema.user)
          .set({
            name,
            role: 'admin',
            disabled: false,
            banned: false,
            emailVerified: true,
            updatedAt: now,
          })
          .where(eq(schema.user.id, existingUser.id))

        const existingAccount = await tx
          .select({ id: schema.account.id })
          .from(schema.account)
          .where(
            and(
              eq(schema.account.userId, existingUser.id),
              eq(schema.account.providerId, 'credential')
            )
          )
          .limit(1)

        if (existingAccount.length === 0) {
          await tx.insert(schema.account).values({
            id: crypto.randomUUID(),
            accountId: existingUser.id,
            providerId: 'credential',
            userId: existingUser.id,
            password: passwordHash,
            createdAt: now,
            updatedAt: now,
          })
        }

        return { created: false, userId: existingUser.id, email }
      }

      const userId = crypto.randomUUID()
      await tx.insert(schema.user).values({
        id: userId,
        name,
        email,
        emailVerified: true,
        role: 'admin',
        disabled: false,
        banned: false,
        createdAt: now,
        updatedAt: now,
      })

      await tx.insert(schema.account).values({
        id: crypto.randomUUID(),
        accountId: userId,
        providerId: 'credential',
        userId,
        password: passwordHash,
        createdAt: now,
        updatedAt: now,
      })

      return { created: true, userId, email }
    })

    return outcome
  } finally {
    await pool.end()
  }
}

const isEntryPoint =
  typeof process !== 'undefined' &&
  Array.isArray(process.argv) &&
  process.argv[1]?.replace(/\\/g, '/').endsWith('src/db/create-admin.ts')

if (isEntryPoint) {
  const url = process.env.DATABASE_URL
  if (!url) {
    console.error('Create admin failed: DATABASE_URL is required.')
    process.exit(1)
  }
  try {
    assertSafeDatabaseCliExecution('admin:create', url)
  } catch (error: unknown) {
    console.error('Create admin blocked:', error instanceof Error ? error.message : String(error))
    process.exit(1)
  }
  createFirstAdmin({ databaseUrl: url })
    .then((result) => {
      console.log(
        result.created
          ? `Admin account created (${result.userId}).`
          : `Admin account already existed and is active (${result.userId}).`
      )
    })
    .catch((err: unknown) => {
      console.error('Create admin failed:', err instanceof Error ? err.message : String(err))
      process.exit(1)
    })
}
