const LOCAL_FALLBACK_URL = 'http://localhost:3000'

function normalizeOrigin(rawUrl: string | undefined): string | null {
  const trimmed = rawUrl?.trim()
  if (!trimmed) return null
  try {
    return new URL(trimmed).origin
  } catch {
    return null
  }
}

export function resolveSiteUrl(requestHost?: string | null): string {
  const vercelEnv = process.env.VERCEL_ENV?.trim()
  const vercelUrl = process.env.VERCEL_URL?.trim()

  if (vercelEnv === 'preview' && vercelUrl) {
    return `https://${vercelUrl}`
  }

  const configured = normalizeOrigin(process.env.NEXT_PUBLIC_SITE_URL)
  if (configured) {
    return configured
  }

  if (vercelUrl) {
    return `https://${vercelUrl}`
  }

  const branchUrl = process.env.VERCEL_BRANCH_URL?.trim()
  if (branchUrl) {
    return `https://${branchUrl}`
  }

  const cleanHost = requestHost?.trim().toLowerCase()
  if (cleanHost) {
    const scheme =
      cleanHost.includes('localhost') || cleanHost.includes('127.0.0.1') ? 'http' : 'https'
    const fromHost = normalizeOrigin(`${scheme}://${cleanHost}`)
    if (fromHost) return fromHost
  }

  return LOCAL_FALLBACK_URL
}

function isNonIndexableHost(hostnameOrUrl: string): boolean {
  const lower = hostnameOrUrl.trim().toLowerCase()
  return (
    !lower ||
    lower.includes('.vercel.app') ||
    lower.includes('localhost') ||
    lower.includes('127.0.0.1') ||
    lower.includes('0.0.0.0')
  )
}

export function isIndexingAllowed(requestHost?: string | null): boolean {
  if (process.env.ALLOW_INDEXING?.trim().toLowerCase() !== 'true') {
    return false
  }

  const vercelEnv = process.env.VERCEL_ENV?.trim().toLowerCase()
  if (vercelEnv && vercelEnv !== 'production') {
    return false
  }

  if (requestHost && isNonIndexableHost(requestHost)) {
    return false
  }

  const siteUrl = resolveSiteUrl(requestHost)
  if (isNonIndexableHost(siteUrl)) {
    return false
  }

  return true
}
