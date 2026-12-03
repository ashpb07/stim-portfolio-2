import fs from 'node:fs'
import dotenv from 'dotenv'

const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '::1', '0.0.0.0'])

export function extractDatabaseHost(connectionString: string): string {
  try {
    return new URL(connectionString).hostname || 'unknown-host'
  } catch {
    return 'unknown-host'
  }
}

function readDotEnvLocalUrls(): Set<string> {
  const urls = new Set<string>()
  if (!fs.existsSync('.env.local')) {
    return urls
  }
  try {
    const parsed = dotenv.parse(fs.readFileSync('.env.local', 'utf8'))
    if (parsed.DATABASE_URL?.trim()) urls.add(parsed.DATABASE_URL.trim())
    if (parsed.DATABASE_URL_UNPOOLED?.trim()) urls.add(parsed.DATABASE_URL_UNPOOLED.trim())
  } catch {
    // Treat unreadable .env.local conservatively
  }
  return urls
}

export function assertSafeDatabaseCliExecution(
  actionName: string,
  connectionString: string,
  argv: readonly string[] = process.argv.slice(2),
  env: Record<string, string | undefined> = process.env
): string {
  const host = extractDatabaseHost(connectionString)
  console.log(`[${actionName}] Target database host: ${host}`)

  const isLocalHost = LOCAL_HOSTS.has(host.toLowerCase())
  const hasConfirmFlag = argv.includes('--confirm-production')
  const requestedProduction = argv.includes('--production')
  const prodEnv =
    env.NODE_ENV === 'production' ||
    env.VERCEL_ENV === 'production' ||
    env.DB_TARGET === 'production'

  const devUrlsFromLocalEnv = readDotEnvLocalUrls()
  const matchesLocalDevEnv = !isLocalHost && devUrlsFromLocalEnv.has(connectionString.trim())

  const requiresConfirmation =
    requestedProduction || prodEnv || (!isLocalHost && !matchesLocalDevEnv)

  if (requiresConfirmation && !hasConfirmFlag) {
    throw new Error(
      `Refusing to run ${actionName} against database host "${host}" without explicit --confirm-production flag.`
    )
  }

  return host
}
