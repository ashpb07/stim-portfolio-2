import { test, expect, type Page } from '@playwright/test'
import { eq, like } from 'drizzle-orm'
import { db, auditLogs, pricingPlans, siteSettings } from '../../src/db'

test.describe.configure({ mode: 'serial' })

async function loginAsDevAdmin(page: Page) {
  const email = process.env.ADMIN_EMAIL || 'admin@stimsolutions.local'
  const password = process.env.ADMIN_PASSWORD
  if (!password) {
    throw new Error('ADMIN_PASSWORD missing for E2E test')
  }
  await page.goto('/login')
  await page.getByLabel('Email').fill(email)
  await page.getByLabel('Password').fill(password)
  await page.getByRole('button', { name: /sign in/i }).click()
  await page.waitForURL(/\/admin/)
}

async function scrollToPricing(page: Page) {
  await page.locator('#pricing').scrollIntoViewIfNeeded()
  await page.waitForTimeout(450)
}

test.describe('Pricing rolling digits, toggle, and button hover', () => {
  test('renders no toggle when unconfigured, plays one-time reveal roll on scroll, and swaps button arrow on hover & focus', async ({
    page,
    request,
  }) => {
    const health = await request.get('/api/health')
    test.skip(!health.ok(), 'Skipped when database is not configured')

    const errors: string[] = []
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text())
    })

    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto('/', { waitUntil: 'networkidle' })
    await page.evaluate(() => document.fonts.ready)

    // Without alternate pricing configured in DB, toggle does not render
    await expect(page.locator('#pricing [role="radiogroup"]')).toHaveCount(0)

    // Scroll into view -> triggers one-time digit roll from 0 to stored price and settles on "$1,499"
    const firstCard = page.locator('#pricing .price-card').first()
    const livePrice = firstCard.locator('.sr-only[aria-live="polite"]')
    const visualPrice = firstCard.locator('.pricing-price-value')
    await expect(livePrice).toHaveText('$1,499')

    await firstCard.scrollIntoViewIfNeeded()
    await page.waitForTimeout(250)
    expect(await firstCard.locator('.rolling-number-slot').count()).toBeGreaterThan(0)
    expect(await visualPrice.textContent()).not.toBe('$1,499')

    await page.waitForTimeout(1200)
    expect(await visualPrice.textContent()).toBe('$1,499')

    // Scrolling away and returning must NOT replay reveal roll
    await page.evaluate(() => window.scrollTo(0, 0))
    await page.waitForTimeout(150)
    await firstCard.scrollIntoViewIfNeeded()
    await page.waitForTimeout(120)
    expect(await visualPrice.textContent()).toBe('$1,499')
    expect(firstCard.locator('.rolling-number-slot')).toHaveCount(0)

    // Button hover & keyboard focus triggers background fill and arrow swap
    const cta = firstCard.locator('.pricing-cta-btn')
    const arrowIn = cta.locator('.pricing-cta-arrow--in')
    const arrowOut = cta.locator('.pricing-cta-arrow--out')
    expect(await arrowIn.evaluate((el) => getComputedStyle(el).opacity)).toBe('0')

    await cta.hover()
    await page.waitForTimeout(350)
    expect(Number(await arrowIn.evaluate((el) => getComputedStyle(el).opacity))).toBeGreaterThan(
      0.9
    )
    expect(Number(await arrowOut.evaluate((el) => getComputedStyle(el).opacity))).toBeLessThan(0.1)

    await page.mouse.move(10, 10)
    await cta.focus()
    await page.waitForTimeout(350)
    expect(Number(await arrowIn.evaluate((el) => getComputedStyle(el).opacity))).toBeGreaterThan(
      0.9
    )

    expect(errors).toEqual([])
  })

  test('verifies toggle, mid-roll animation, box stability, keyboard nav, rapid double-toggle, 360px & reduced-motion with test alternate pricing', async ({
    browser,
    page,
    request,
  }) => {
    test.setTimeout(120_000)
    const health = await request.get('/api/health')
    test.skip(!health.ok() || !process.env.ADMIN_PASSWORD, 'Skipped without DB or admin password')

    const testSlugNum = `test-price-num-${Date.now()}`
    const testSlugCustom = `test-price-txt-${Date.now()}`

    const origSettings = (
      await db.select().from(siteSettings).where(eq(siteSettings.id, 1)).limit(1)
    )[0]

    try {
      await loginAsDevAdmin(page)

      // 1. Configure toggle labels in /admin/settings
      await page.goto('/admin/settings')
      await page.getByLabel('Primary Option Label').fill('Monthly')
      await page.getByLabel('Alternate Option Label').fill('Yearly')
      await page
        .getByRole('button', { name: /save settings/i })
        .first()
        .click()
      await expect(page.getByText(/site settings saved/i)).toBeVisible({ timeout: 10000 })

      // 2. Create test numeric plan ($15 -> $10, -33%) & non-numeric plan via /admin/content?tab=pricing
      await page.goto('/admin/content?tab=pricing')
      await page.getByRole('button', { name: '+ New Pricing Plan' }).click()
      await page.getByLabel('Plan Name').fill('Test Pro')
      await page.getByLabel('Plan Slug').fill(testSlugNum)
      await page.getByLabel('Price', { exact: true }).fill('$15')
      await page.getByLabel('Billing Period', { exact: true }).fill('/ month')
      await page.getByLabel('Primary Caption').fill('Billed monthly')
      await page.getByLabel('Primary Numeric Amount').fill('15')
      await page.getByLabel('Alternate Price Text').fill('$10')
      await page.getByLabel('Alternate Billing Period').fill('/ month')
      await page.getByLabel('Alternate Caption Text').fill('$120 billed yearly')
      await page.getByLabel('Alternate Numeric Amount').fill('10')
      await page.getByLabel('Plan Status').selectOption('published')
      await page.getByLabel('Plan Description').fill('Test plan for rolling digit verification.')
      await page.getByLabel('Plan Features (one per line)').fill('50 GB media storage')
      await page.getByRole('button', { name: 'Save Plan' }).click()
      await expect(page.locator('.glass-dark').filter({ hasText: 'Test Pro' })).toBeVisible({
        timeout: 10000,
      })

      await page.getByRole('button', { name: '+ New Pricing Plan' }).click()
      await page.getByLabel('Plan Name').fill('Test Custom')
      await page.getByLabel('Plan Slug').fill(testSlugCustom)
      await page.getByLabel('Price', { exact: true }).fill('Custom')
      await page.getByLabel('Billing Period', { exact: true }).fill('/ quote')
      await page.getByLabel('Alternate Price Text').fill('Custom Annual')
      await page.getByLabel('Plan Status').selectOption('published')
      await page.getByLabel('Plan Description').fill('Test non-numeric plan for vertical roll.')
      await page.getByLabel('Plan Features (one per line)').fill('Dedicated team')
      await page.getByRole('button', { name: 'Save Plan' }).click()
      await expect(page.locator('.glass-dark').filter({ hasText: 'Test Custom' })).toBeVisible({
        timeout: 10000,
      })

      // Verify audit log entries appear on /admin/audit
      await page.goto('/admin/audit')
      await expect(page.getByText('pricing.create').first()).toBeVisible()

      // 3. Test public page at 1440px
      const errors: string[] = []
      page.on('console', (msg) => {
        if (msg.type() === 'error') errors.push(msg.text())
      })

      await page.setViewportSize({ width: 1440, height: 900 })
      await page.goto('/', { waitUntil: 'networkidle' })
      await page.evaluate(() => document.fonts.ready)
      await scrollToPricing(page)

      const radiogroup = page.locator('#pricing [role="radiogroup"]')
      await expect(radiogroup).toBeVisible()
      const yearlyRadio = radiogroup.getByRole('radio', { name: /yearly/i })
      const monthlyRadio = radiogroup.getByRole('radio', { name: /monthly/i })
      await expect(yearlyRadio).toContainText('-33%')

      const numCard = page.locator(`#pricing [data-pricing-plan-slug="${testSlugNum}"]`)
      const customCard = page.locator(`#pricing [data-pricing-plan-slug="${testSlugCustom}"]`)
      const numLive = numCard.locator('.sr-only[aria-live="polite"]')
      const numVisual = numCard.locator('.pricing-price-value')
      const numBlock = numCard.locator('.pricing-price-row')

      await expect(numLive).toHaveText('$15')
      expect(await numVisual.textContent()).toBe('$15')

      const cardBoxBefore = await numCard.boundingBox()
      const blockBoxBefore = await numBlock.boundingBox()
      expect(cardBoxBefore).not.toBeNull()
      expect(blockBoxBefore).not.toBeNull()

      // Click Yearly -> live text becomes "$10", at ~250ms reel is mid-roll (slot active & text differs from both "$15" and "$10")
      await yearlyRadio.click()
      await expect(numLive).toHaveText('$10')
      await page.waitForTimeout(250)

      const midText = await numVisual.textContent()
      expect(midText).not.toBe('$15')
      expect(midText).not.toBe('$10')
      expect(await numVisual.locator('.rolling-number-slot').count()).toBeGreaterThan(0)

      const cardBoxMid = await numCard.boundingBox()
      expect(
        Math.abs((cardBoxMid?.height ?? 0) - (cardBoxBefore?.height ?? 0))
      ).toBeLessThanOrEqual(1)

      // At ~1200ms it settles cleanly on "$10" and box remains within 1px
      await page.waitForTimeout(1050)
      expect(await numVisual.textContent()).toBe('$10')
      expect(await numCard.locator('.pricing-caption-row').textContent()).toBe('$120 billed yearly')
      expect(await customCard.locator('.pricing-price-value').textContent()).toBe('Custom Annual')

      const cardBoxAfter = await numCard.boundingBox()
      const blockBoxAfter = await numBlock.boundingBox()
      expect(
        Math.abs((cardBoxAfter?.height ?? 0) - (cardBoxBefore?.height ?? 0))
      ).toBeLessThanOrEqual(1)
      expect(
        Math.abs((blockBoxAfter?.height ?? 0) - (blockBoxBefore?.height ?? 0))
      ).toBeLessThanOrEqual(1)

      // Keyboard navigation: ArrowLeft selects Monthly, Space triggers Yearly cleanly
      await yearlyRadio.focus()
      await expect(yearlyRadio).toBeFocused()
      await page.keyboard.press('ArrowLeft')
      await expect(monthlyRadio).toHaveAttribute('aria-checked', 'true')
      await expect(numLive).toHaveText('$15')
      await page.waitForTimeout(1100)
      expect(await numVisual.textContent()).toBe('$15')

      // Rapid double-toggle ends cleanly on original value with zero stuck reels
      await yearlyRadio.click()
      await page.waitForTimeout(140)
      await monthlyRadio.click()
      await page.waitForTimeout(1200)
      expect(await numVisual.textContent()).toBe('$15')
      expect(await numVisual.locator('.rolling-number-slot').count()).toBe(0)

      // 4. Mobile 360px overflow + centered toggle check
      await page.setViewportSize({ width: 360, height: 800 })
      await page.waitForTimeout(200)
      const overflow360 = await page.evaluate(
        () => document.documentElement.scrollWidth > document.documentElement.clientWidth
      )
      expect(overflow360).toBe(false)
      const toggleBox360 = await radiogroup.boundingBox()
      expect(toggleBox360).not.toBeNull()
      expect(Math.abs(toggleBox360!.x + toggleBox360!.width / 2 - 180)).toBeLessThanOrEqual(2)

      // 5. Reduced motion: toggle changes immediately with no reel slots, button hover changes fill only
      const rmCtx = await browser.newContext({
        viewport: { width: 1440, height: 900 },
        reducedMotion: 'reduce',
      })
      const rmPage = await rmCtx.newPage()
      await rmPage.goto('/', { waitUntil: 'networkidle' })
      const rmNumCard = rmPage.locator(`#pricing [data-pricing-plan-slug="${testSlugNum}"]`)
      await rmNumCard.scrollIntoViewIfNeeded()
      await rmPage
        .locator('#pricing [role="radiogroup"]')
        .getByRole('radio', { name: /yearly/i })
        .click()
      await rmPage.waitForTimeout(60)
      expect(await rmNumCard.locator('.pricing-price-value').textContent()).toBe('$10')
      expect(await rmNumCard.locator('.rolling-number-slot').count()).toBe(0)

      const rmCta = rmNumCard.locator('.pricing-cta-btn')
      const rmBgBefore = await rmCta.evaluate((el) => getComputedStyle(el).backgroundColor)
      await rmCta.hover()
      await rmPage.waitForTimeout(250)
      const rmBgAfter = await rmCta.evaluate((el) => getComputedStyle(el).backgroundColor)
      expect(rmBgAfter).not.toBe(rmBgBefore)
      expect(
        await rmCta.locator('.pricing-cta-arrow--in').evaluate((el) => getComputedStyle(el).opacity)
      ).toBe('0')
      await rmCtx.close()

      expect(errors).toEqual([])
    } finally {
      // Delete test plans via admin UI when possible so Next.js live PRICING cache revalidates
      try {
        await page.goto('/admin/content?tab=pricing')
        for (const planName of ['Test Pro', 'Test Custom']) {
          const delBtn = page
            .locator('.glass-dark')
            .filter({ hasText: planName })
            .getByRole('button', { name: /delete/i })
          if ((await delBtn.count()) > 0) {
            await delBtn.first().click()
            await page.getByRole('button', { name: /confirm delete/i }).click()
            await page.waitForTimeout(300)
          }
        }
      } catch {
        // Fallback DB cleanup below handles remaining rows
      }

      const createdRows = await db
        .select({ id: pricingPlans.id })
        .from(pricingPlans)
        .where(like(pricingPlans.slug, 'test-price-%'))
      for (const row of createdRows) {
        await db.delete(auditLogs).where(eq(auditLogs.entityId, row.id))
      }
      await db.delete(pricingPlans).where(like(pricingPlans.slug, 'test-price-%'))

      if (origSettings) {
        await db
          .update(siteSettings)
          .set({
            pricingOptionPrimaryLabel: origSettings.pricingOptionPrimaryLabel,
            pricingOptionAltLabel: origSettings.pricingOptionAltLabel,
          })
          .where(eq(siteSettings.id, 1))
      }

      // Re-save empty toggle settings through UI so live server cache refreshes cleanly
      await page.goto('/admin/settings')
      await page
        .getByLabel('Primary Option Label')
        .fill(origSettings?.pricingOptionPrimaryLabel ?? '')
      await page
        .getByLabel('Alternate Option Label')
        .fill(origSettings?.pricingOptionAltLabel ?? '')
      await page
        .getByRole('button', { name: /save settings/i })
        .first()
        .click()
      await expect(page.getByText(/site settings saved/i)).toBeVisible({ timeout: 10000 })

      await page.goto('/')
      await expect(page.locator('#pricing [role="radiogroup"]')).toHaveCount(0)
    }
  })
})
