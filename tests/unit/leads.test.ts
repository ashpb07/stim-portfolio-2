import { describe, expect, it } from 'vitest'
import { contactSubmissionSchema } from '@/lib/validation/leads'
import { createContactFormToken, verifyContactFormToken } from '@/lib/leads/form-token'
import { buildLeadsCsv, escapeCsvCell } from '@/lib/leads/csv'

describe('Contact validation, signed form token & CSV formula escaping', () => {
  it('validates contact form payloads with Zod', () => {
    const ok = contactSubmissionSchema.safeParse({
      name: 'Ada Lovelace',
      email: 'ada@example.com',
      projectType: 'Web App',
      message: 'We would like to build a bold digital platform.',
      website: '',
      formToken: '1700000000.abcdef',
    })
    expect(ok.success).toBe(true)

    const badEmail = contactSubmissionSchema.safeParse({
      name: 'Ada',
      email: 'not-an-email',
      message: 'Long enough project description.',
      formToken: '1700000000.abcdef',
    })
    expect(badEmail.success).toBe(false)
  })

  it('verifies HMAC-signed form timestamp tokens and rejects fast, tampered, or expired tokens', () => {
    const issued = 1_700_000_000_000
    const token = createContactFormToken(issued)

    expect(verifyContactFormToken(token, { nowMs: issued + 5000 }).valid).toBe(true)
    expect(verifyContactFormToken(token, { nowMs: issued + 500 }).valid).toBe(false)
    expect(verifyContactFormToken(token, { nowMs: issued + 3 * 60 * 60 * 1000 }).valid).toBe(false)
    expect(verifyContactFormToken(`${issued}.0000`, { nowMs: issued + 5000 }).valid).toBe(false)
  })

  it('escapes CSV cells and neutralizes spreadsheet formula injection', () => {
    expect(escapeCsvCell('=CMD("calc")')).toBe('"\'=CMD(""calc"")"')
    expect(escapeCsvCell('+1234')).toBe('"\'+1234"')
    expect(escapeCsvCell('-1234')).toBe('"\'-1234"')
    expect(escapeCsvCell('@SUM(A1:A2)')).toBe('"\'@SUM(A1:A2)"')
    expect(escapeCsvCell('\t=HYPERLINK()')).toBe('"\'\t=HYPERLINK()"')
    expect(escapeCsvCell('  =1+1')).toBe('"\'  =1+1"')
    expect(escapeCsvCell('Normal "quoted" text')).toBe('"Normal ""quoted"" text"')

    const csv = buildLeadsCsv([
      {
        id: '1',
        name: '=1+1',
        email: 'user@example.com',
        projectType: 'Web',
        message: 'Hello world',
        status: 'new',
        createdAt: new Date('2026-01-01T00:00:00.000Z'),
      },
    ])
    expect(csv).toContain('"\'=1+1"')
  })
})
