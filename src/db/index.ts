import { neonConfig, Pool } from '@neondatabase/serverless'
import { drizzle, type NeonDatabase } from 'drizzle-orm/neon-serverless'
import ws from 'ws'
import * as schema from './schema'

if (typeof WebSocket === 'undefined') {
  neonConfig.webSocketConstructor = ws
}

export type AppDatabase = NeonDatabase<typeof schema>

const globalForDb = globalThis as unknown as {
  __stimPool?: Pool
  __stimDb?: AppDatabase
}

export function isDatabaseConfigured(): boolean {
  return Boolean(process.env.DATABASE_URL?.trim())
}

export function getPool(): Pool {
  if (globalForDb.__stimPool) {
    return globalForDb.__stimPool
  }
  const connectionString = process.env.DATABASE_URL?.trim()
  if (!connectionString) {
    throw new Error('DATABASE_URL is not configured. Check your environment variables.')
  }
  const pool = new Pool({ connectionString })
  globalForDb.__stimPool = pool
  return pool
}

export function getDb(): AppDatabase {
  if (globalForDb.__stimDb) {
    return globalForDb.__stimDb
  }
  const dbInstance = drizzle({ client: getPool(), schema })
  globalForDb.__stimDb = dbInstance
  return dbInstance
}

export const db: AppDatabase = new Proxy({} as AppDatabase, {
  get(_target, prop, receiver) {
    const instance = getDb()
    const value = Reflect.get(instance, prop, receiver)
    return typeof value === 'function' ? value.bind(instance) : value
  },
})

export * from './schema'
