import { APIError, betterAuth } from 'better-auth'
import { drizzleAdapter } from 'better-auth/adapters/drizzle'
import { nextCookies } from 'better-auth/next-js'
import { eq } from 'drizzle-orm'
import { db, user as userTable } from '@/db'
import * as schema from '@/db/schema'
import { buildPasswordResetEmail, sendTrackedEmail } from '@/lib/email/resend'

export function getTrustedOrigins(): string[] {
  const candidates = [
    process.env.NEXT_PUBLIC_SITE_URL,
    process.env.BETTER_AUTH_URL,
    process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : undefined,
    process.env.VERCEL_BRANCH_URL ? `https://${process.env.VERCEL_BRANCH_URL}` : undefined,
    process.env.VERCEL_PROJECT_PRODUCTION_URL
      ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
      : undefined,
  ]

  if (process.env.NODE_ENV !== 'production') {
    candidates.push('http://localhost:3000', 'http://127.0.0.1:3000')
  }

  const origins = new Set<string>()
  for (const item of candidates) {
    if (!item) continue
    try {
      const parsed = new URL(item)
      origins.add(parsed.origin)
      if (parsed.hostname === 'localhost') {
        origins.add(`${parsed.protocol}//127.0.0.1${parsed.port ? `:${parsed.port}` : ''}`)
      } else if (parsed.hostname === '127.0.0.1') {
        origins.add(`${parsed.protocol}//localhost${parsed.port ? `:${parsed.port}` : ''}`)
      }
    } catch {
      // Ignore malformed env values
    }
  }
  return Array.from(origins)
}

function createAuthInstance() {
  const secret = process.env.BETTER_AUTH_SECRET?.trim()
  if (!secret) {
    throw new Error('BETTER_AUTH_SECRET is required to initialize authentication.')
  }

  const isPreview = process.env.VERCEL_ENV?.trim() === 'preview'
  const baseURL =
    (isPreview && process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : undefined) ||
    process.env.BETTER_AUTH_URL?.trim() ||
    process.env.NEXT_PUBLIC_SITE_URL?.trim() ||
    (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : 'http://localhost:3000')

  return betterAuth({
    secret,
    baseURL,
    trustedOrigins: getTrustedOrigins(),
    advanced: {
      useSecureCookies: baseURL.startsWith('https://'),
    },
    database: drizzleAdapter(db, {
      provider: 'pg',
      schema,
    }),
    user: {
      additionalFields: {
        role: {
          type: 'string',
          required: false,
          defaultValue: 'editor',
          input: false,
        },
        disabled: {
          type: 'boolean',
          required: false,
          defaultValue: false,
          input: false,
        },
        banned: {
          type: 'boolean',
          required: false,
          defaultValue: false,
          input: false,
        },
      },
    },
    emailAndPassword: {
      enabled: true,
      disableSignUp: true,
      minPasswordLength: 8,
      maxPasswordLength: 128,
      resetPasswordTokenExpiresIn: 3600,
      sendResetPassword: async ({ user, url }) => {
        const emailPayload = buildPasswordResetEmail(url, user.name)
        await sendTrackedEmail({
          kind: 'password_reset',
          to: user.email,
          subject: emailPayload.subject,
          html: emailPayload.html,
          text: emailPayload.text,
        })
      },
    },
    session: {
      expiresIn: 60 * 60 * 24 * 7, // 7 days
      updateAge: 60 * 60 * 24,
      cookieCache: {
        enabled: false,
      },
    },
    databaseHooks: {
      session: {
        create: {
          before: async (sessionRecord) => {
            const rows = await db
              .select({
                disabled: userTable.disabled,
                banned: userTable.banned,
              })
              .from(userTable)
              .where(eq(userTable.id, sessionRecord.userId))
              .limit(1)
            const found = rows[0]
            if (!found || found.disabled || found.banned) {
              throw new APIError('FORBIDDEN', {
                message: 'Invalid email or password.',
              })
            }
          },
        },
      },
    },
    plugins: [nextCookies()],
  })
}

type AuthInstance = ReturnType<typeof createAuthInstance>

const globalForAuth = globalThis as unknown as {
  __stimAuth?: AuthInstance
}

export function getAuth(): AuthInstance {
  if (!globalForAuth.__stimAuth) {
    globalForAuth.__stimAuth = createAuthInstance()
  }
  return globalForAuth.__stimAuth
}
