// @vitest-environment node
import { config } from 'dotenv'
import { afterAll, describe, expect, it } from 'vitest'
import { eq, like } from 'drizzle-orm'
import { NextRequest } from 'next/server'

config({ path: '.env.local', override: false })

const hasDb = Boolean(process.env.DATABASE_URL && process.env.BETTER_AUTH_SECRET)

describe.skipIf(!hasDb)(
  'Phase 5 Contact Submission, Email Delivery, Rate Limits & Export (DB)',
  () => {
    const testPrefix = `test-lead-${Date.now()}`
    const testEmail = `${testPrefix}@example.com`

    afterAll(async () => {
      if (!hasDb) return
      const { setCustomEmailSenderForTests } = await import('@/lib/email/resend')
      setCustomEmailSenderForTests(null)
      const { db, emailDeliveries, leads, rateLimits } = await import('@/db')
      const { inArray } = await import('drizzle-orm')
      const testLeads = await db
        .select({ id: leads.id })
        .from(leads)
        .where(like(leads.email, `${testPrefix}%`))
      const testLeadIds = testLeads.map((l) => l.id)
      if (testLeadIds.length > 0) {
        await db.delete(emailDeliveries).where(inArray(emailDeliveries.leadId, testLeadIds))
      }
      await db.delete(emailDeliveries).where(like(emailDeliveries.recipientEmail, `${testPrefix}%`))
      await db.delete(leads).where(like(leads.email, `${testPrefix}%`))
      await db.delete(rateLimits).where(like(rateLimits.key, 'contact:submit:%'))
    })

    it('saves lead first even when email transport fails, persists company & chips, and records delivery failures', async () => {
      const { setCustomEmailSenderForTests } = await import('@/lib/email/resend')
      setCustomEmailSenderForTests(async () => ({
        id: null,
        error: 'Simulated Resend sandbox limit',
      }))

      const { createContactFormToken } = await import('@/lib/leads/form-token')
      const { POST } = await import('@/app/api/contact/route')

      const validToken = createContactFormToken(Date.now() - 5000)
      const ip = `198.51.100.${Math.floor(Math.random() * 200) + 1}`

      const req = new NextRequest('http://localhost:3000/api/contact', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-forwarded-for': ip,
        },
        body: JSON.stringify({
          name: 'Test Lead User',
          email: testEmail,
          company: 'Acme Studio <Test>',
          projectType: 'Web Design & Development, Branding & Identity',
          message: 'Testing that leads persist even when Resend rejects a recipient.',
          website: '',
          formToken: validToken,
        }),
      })

      const res = await POST(req)
      expect(res.status).toBe(201)
      const json = (await res.json()) as {
        ok: boolean
        leadId: string
        confirmationDeliveryStatus: string
      }
      expect(json.ok).toBe(true)
      expect(json.confirmationDeliveryStatus).toBe('failed')

      const { db, emailDeliveries, leads } = await import('@/db')
      const savedLead = await db.select().from(leads).where(eq(leads.id, json.leadId)).limit(1)
      expect(savedLead).toHaveLength(1)
      expect(savedLead[0]?.email).toBe(testEmail)
      expect(savedLead[0]?.company).toBe('Acme Studio <Test>')
      expect(savedLead[0]?.projectType).toBe('Web Design & Development, Branding & Identity')

      const deliveries = await db
        .select()
        .from(emailDeliveries)
        .where(eq(emailDeliveries.leadId, json.leadId))
      expect(deliveries.length).toBeGreaterThanOrEqual(1)
      expect(deliveries.some((d) => d.status === 'failed')).toBe(true)
    })

    it('rejects honeypot submissions and enforces contact rate limits', async () => {
      const { setCustomEmailSenderForTests } = await import('@/lib/email/resend')
      setCustomEmailSenderForTests(async () => ({ id: 'mock-id', error: null }))

      const { createContactFormToken } = await import('@/lib/leads/form-token')
      const { POST } = await import('@/app/api/contact/route')

      const ip = `198.51.100.${Math.floor(Math.random() * 200) + 1}`
      const botReq = new NextRequest('http://localhost:3000/api/contact', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-forwarded-for': ip,
        },
        body: JSON.stringify({
          name: 'Spam Bot',
          email: `${testPrefix}-bot@example.com`,
          projectType: '',
          message: 'Buy stuff from my automated spam script!',
          website: 'https://spam.example.com',
          formToken: createContactFormToken(Date.now() - 5000),
        }),
      })
      const botRes = await POST(botReq)
      expect(botRes.status).toBe(400)

      // Exhaust 5-per-window rate limit on this IP (1 already used by botReq)
      for (let i = 0; i < 4; i++) {
        const r = await POST(
          new NextRequest('http://localhost:3000/api/contact', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'x-forwarded-for': ip },
            body: JSON.stringify({
              name: 'Valid User',
              email: `${testPrefix}-rl-${i}@example.com`,
              projectType: 'Branding',
              message: 'Testing rate limits on contact endpoint.',
              website: '',
              formToken: createContactFormToken(Date.now() - 5000),
            }),
          })
        )
        expect(r.status).toBe(201)
      }

      const blocked = await POST(
        new NextRequest('http://localhost:3000/api/contact', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'x-forwarded-for': ip },
          body: JSON.stringify({
            name: 'Blocked User',
            email: `${testPrefix}-rl-blocked@example.com`,
            projectType: 'Branding',
            message: 'This 6th request should hit rate limit.',
            website: '',
            formToken: createContactFormToken(Date.now() - 5000),
          }),
        })
      )
      expect(blocked.status).toBe(429)
    })

    it('rejects unauthenticated CSV export requests with 401', async () => {
      const { GET } = await import('@/app/api/leads/export/route')
      const req = new NextRequest('http://localhost:3000/api/leads/export')
      const res = await GET(req)
      expect(res.status).toBe(401)
    })
  }
)
