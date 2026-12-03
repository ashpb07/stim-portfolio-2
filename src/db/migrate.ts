import { config } from 'dotenv'
import { neonConfig, Pool } from '@neondatabase/serverless'
import { drizzle } from 'drizzle-orm/neon-serverless'
import { migrate } from 'drizzle-orm/neon-serverless/migrator'
import ws from 'ws'
import { assertSafeDatabaseCliExecution } from './cli-guard'

config({ path: '.env.local', override: false })

if (typeof WebSocket === 'undefined') {
  neonConfig.webSocketConstructor = ws
}

async function main() {
  const url = process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL
  if (!url) {
    throw new Error('DATABASE_URL_UNPOOLED (or DATABASE_URL) is required to run migrations.')
  }

  assertSafeDatabaseCliExecution('db:migrate', url)

  const pool = new Pool({ connectionString: url })
  const db = drizzle({ client: pool })

  try {
    console.log('Running Drizzle migrations...')
    await migrate(db, { migrationsFolder: './drizzle' })
    console.log('Migrations applied successfully.')
  } finally {
    await pool.end()
  }
}

main().catch((error: unknown) => {
  console.error('Migration failed:', error instanceof Error ? error.message : String(error))
  process.exit(1)
})
