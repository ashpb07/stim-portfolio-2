import { describe, expect, it } from 'vitest'
import { hasPermission, ROLE_PERMISSIONS, type Permission } from '@/lib/auth/permissions'
import { getTrustedOrigins } from '@/lib/auth/auth'
import { hashInvitationToken, generateInvitationToken } from '@/lib/auth/invitations'
import { escapeHtml, sanitizeEmailHeader } from '@/lib/email/resend'

const ALL_PERMISSIONS: Permission[] = [
  'content:read',
  'content:write',
  'content:publish',
  'content:delete',
  'media:read',
  'media:upload',
  'media:delete',
  'leads:read',
  'leads:write',
  'leads:delete',
  'leads:export',
  'email:retry',
  'settings:write',
  'users:manage',
  'audit:read',
]

describe('RBAC permissions matrix', () => {
  it('denies every protected permission to anonymous or unknown roles', () => {
    for (const perm of ALL_PERMISSIONS) {
      expect(hasPermission(null, perm)).toBe(false)
      expect(hasPermission(undefined, perm)).toBe(false)
      expect(hasPermission('', perm)).toBe(false)
      expect(hasPermission('superadmin', perm)).toBe(false)
    }
  })

  it('grants editors content, media, and lead management but denies admin-only operations', () => {
    const adminOnly: Permission[] = ['leads:delete', 'settings:write', 'users:manage', 'audit:read']
    for (const perm of ALL_PERMISSIONS) {
      if (adminOnly.includes(perm)) {
        expect(hasPermission('editor', perm)).toBe(false)
      } else {
        expect(hasPermission('editor', perm)).toBe(true)
      }
    }
  })

  it('grants admins every protected permission', () => {
    for (const perm of ALL_PERMISSIONS) {
      expect(hasPermission('admin', perm)).toBe(true)
      expect(ROLE_PERMISSIONS.admin.has(perm)).toBe(true)
    }
  })
})

describe('Trusted origins & invitation hashing & email sanitization', () => {
  it('never emits wildcard origins in getTrustedOrigins', () => {
    const origins = getTrustedOrigins()
    for (const origin of origins) {
      expect(origin).not.toContain('*')
      expect(() => new URL(origin)).not.toThrow()
    }
  })

  it('hashes invitation tokens deterministically using SHA-256 hex without storing raw token', () => {
    const { rawToken, tokenHash } = generateInvitationToken()
    expect(rawToken.length).toBeGreaterThanOrEqual(32)
    expect(tokenHash).toMatch(/^[a-f0-9]{64}$/)
    expect(tokenHash).not.toBe(rawToken)
    expect(hashInvitationToken(rawToken)).toBe(tokenHash)
  })

  it('escapes HTML and strips CR/LF header injection vectors', () => {
    expect(escapeHtml('<script>alert("xss")</script>')).toBe(
      '&lt;script&gt;alert(&quot;xss&quot;)&lt;/script&gt;'
    )
    expect(sanitizeEmailHeader('Alice\r\nBcc: evil@attacker.com\n')).toBe(
      'Alice Bcc: evil@attacker.com'
    )
  })
})
