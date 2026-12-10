// @vitest-environment node
import { config } from 'dotenv'
import { afterAll, describe, expect, it, vi } from 'vitest'
import { and, eq, like } from 'drizzle-orm'

config({ path: '.env.local', override: false })

const hasDb = Boolean(process.env.DATABASE_URL && process.env.BETTER_AUTH_SECRET)

vi.mock('next/cache', () => ({
  revalidatePath: vi.fn(),
  revalidateTag: vi.fn(),
  unstable_cache: <T extends (...args: unknown[]) => unknown>(fn: T) => fn,
}))

vi.mock('@/lib/auth/permissions', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/auth/permissions')>()
  return {
    ...actual,
    requirePermission: vi.fn(async () => ({
      user: {
        id: null as unknown as string,
        name: 'Test Pricing Admin',
        email: 'test-pricing-admin@example.com',
        role: 'admin' as const,
      },
      session: { id: 'test-session' },
    })),
    writeAuditLog: vi.fn(actual.writeAuditLog),
  }
})

describe.skipIf(!hasDb)('Pricing Alternate Options Admin Save & Audit Trail (DB)', () => {
  const slug = `test-pricing-alt-${Date.now()}`

  afterAll(async () => {
    if (!hasDb) return
    const { db, auditLogs, pricingPlans } = await import('@/db')
    const leftover = await db
      .select({ id: pricingPlans.id })
      .from(pricingPlans)
      .where(like(pricingPlans.slug, 'test-pricing-alt-%'))
    for (const row of leftover) {
      await db.delete(auditLogs).where(eq(auditLogs.entityId, row.id))
    }
    await db.delete(pricingPlans).where(like(pricingPlans.slug, 'test-pricing-alt-%'))
  })

  it('validates, saves alternate pricing fields, writes audit log, and clearing fields hides toggle', async () => {
    const { db, auditLogs, pricingPlans, siteSettings } = await import('@/db')
    const { savePricingPlanAction } = await import('@/app/admin/actions/content')
    const { shouldShowPricingToggle } = await import('@/lib/pricing/rolling')

    const origSettingsRows = await db.select().from(siteSettings).where(eq(siteSettings.id, 1))
    const orig = origSettingsRows[0]
    expect(orig).toBeTruthy()

    const invalid = await savePricingPlanAction({
      slug,
      name: 'Test Tier',
      price: '$15',
      billingPeriod: '/ month',
      altPriceText: '<img src=x>',
      description: 'Valid test description copy.',
      featured: false,
      ctaLabel: 'Get Started',
      status: 'draft',
      features: ['Feature one'],
    })
    expect(invalid.ok).toBe(false)

    const saved = await savePricingPlanAction({
      slug,
      name: 'Test Tier',
      price: '$15',
      billingPeriod: '/ month',
      captionText: 'Billed monthly',
      priceAmount: 15,
      altPriceText: '$10',
      altPeriodText: '/ month',
      altCaptionText: '$120 billed yearly',
      altPriceAmount: 10,
      description: 'Valid test description copy.',
      featured: false,
      ctaLabel: 'Get Started',
      status: 'draft',
      features: ['Feature one'],
    })
    expect(saved).toEqual({ ok: true })

    const rows = await db.select().from(pricingPlans).where(eq(pricingPlans.slug, slug))
    const row = rows[0]
    expect(row).toBeTruthy()
    expect(row?.altPriceText).toBe('$10')
    expect(row?.altPriceAmount).toBe(10)
    expect(row?.altCaptionText).toBe('$120 billed yearly')

    const logs = await db
      .select()
      .from(auditLogs)
      .where(and(eq(auditLogs.entityType, 'pricing_plan'), eq(auditLogs.entityId, row!.id)))
    expect(logs.length).toBeGreaterThanOrEqual(1)
    expect(logs[0]?.details).toMatchObject({ slug, hasAltPrice: true })

    // Leaving toggle labels or altPriceText empty hides toggle cleanly
    expect(
      shouldShowPricingToggle(
        {
          primaryLabel: orig?.pricingOptionPrimaryLabel ?? null,
          altLabel: orig?.pricingOptionAltLabel ?? null,
        },
        [
          {
            altPriceText: row?.altPriceText ?? null,
          },
        ]
      )
    ).toBe(false)

    // Clean up test audit row for this test entity id specifically
    await db.delete(auditLogs).where(eq(auditLogs.entityId, row!.id))
    await db.delete(pricingPlans).where(eq(pricingPlans.id, row!.id))
  }, 15000)
})
