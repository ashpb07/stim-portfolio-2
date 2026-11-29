import crypto from 'node:crypto'

const MIN_ELAPSED_MS = 1500
const MAX_AGE_MS = 2 * 60 * 60 * 1000 // 2 hours

function getFormSecret(): string {
  return process.env.BETTER_AUTH_SECRET?.trim() || 'stim-contact-form-dev-secret'
}

export function createContactFormToken(issuedAtMs: number = Date.now()): string {
  const payload = String(issuedAtMs)
  const sig = crypto.createHmac('sha256', getFormSecret()).update(payload).digest('hex')
  return `${payload}.${sig}`
}

export function verifyContactFormToken(
  token: string,
  options: { nowMs?: number; minElapsedMs?: number; maxAgeMs?: number } = {}
): { valid: true } | { valid: false; reason: string } {
  const parts = token.split('.')
  if (parts.length !== 2) {
    return { valid: false, reason: 'Invalid form submission token.' }
  }
  const [tsRaw, sigRaw] = parts
  if (!tsRaw || !sigRaw || !/^\d+$/.test(tsRaw) || !/^[a-f0-9]{64}$/.test(sigRaw)) {
    return { valid: false, reason: 'Malformed form submission token.' }
  }

  const expectedSig = crypto.createHmac('sha256', getFormSecret()).update(tsRaw).digest('hex')
  const a = Buffer.from(sigRaw, 'hex')
  const b = Buffer.from(expectedSig, 'hex')
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return { valid: false, reason: 'Form token verification failed.' }
  }

  const issuedAt = Number(tsRaw)
  const now = options.nowMs ?? Date.now()
  const elapsed = now - issuedAt
  const minElapsed = options.minElapsedMs ?? MIN_ELAPSED_MS
  const maxAge = options.maxAgeMs ?? MAX_AGE_MS

  if (elapsed < minElapsed) {
    return {
      valid: false,
      reason: 'Form submitted too quickly. Please wait a moment and try again.',
    }
  }
  if (elapsed > maxAge) {
    return { valid: false, reason: 'Form session expired. Please refresh and try again.' }
  }

  return { valid: true }
}
