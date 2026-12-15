import { test, expect } from '@playwright/test'
import { and, desc, eq } from 'drizzle-orm'
import { auditLogs, db, siteSettings } from '../../src/db'

test.describe.configure({ mode: 'serial' })

test.describe('Contact section (#contact) redesign', () => {
  test('renders two columns at 1440px & 768px, single column at 360px, dark nav adaptation, arrow swap, validation, and mocked submit', async ({
    page,
    request,
  }) => {
    const health = await request.get('/api/health')
    test.skip(!health.ok(), 'Skipped when database is not configured')

    const errors: string[] = []
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text())
    })

    // 1. Desktop 1440x900
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto('/', { waitUntil: 'networkidle' })
    await page.evaluate(() => document.fonts.ready)

    const contact = page.locator('#contact')
    await expect(contact).toBeVisible()
    await expect(contact).toHaveAttribute('data-nav-theme', 'dark')

    await page.evaluate(() => {
      const el = document.getElementById('contact')
      if (el) {
        const y = window.scrollY + el.getBoundingClientRect().top
        window.scrollTo({ top: y, behavior: 'instant' })
      }
    })
    await page.waitForTimeout(400)

    // Navbar adapts to dark theme when #contact is active
    await expect(page.locator('#site-header')).toHaveAttribute('data-theme', 'dark')

    const desktopMetrics = await page.evaluate(() => {
      const sec = document.getElementById('contact')!
      const prev = sec.previousElementSibling as HTMLElement | null
      const footer = document.querySelector('footer') as HTMLElement | null
      const left = sec.querySelector('.contact-left') as HTMLElement
      const right = sec.querySelector('.contact-right') as HTMLElement
      const grid = sec.querySelector('.contact-grid') as HTMLElement
      const heading = sec.querySelector('#contact-heading') as HTMLElement
      const chip = sec.querySelector('[data-testid="contact-email-chip"]') as HTMLElement | null
      const chipImg = chip?.querySelector('img') as HTMLImageElement | null
      const submitBtn = sec.querySelector('button[type="submit"]') as HTMLElement

      const secRect = sec.getBoundingClientRect()
      const leftRect = left.getBoundingClientRect()
      const rightRect = right.getBoundingClientRect()

      return {
        bg: getComputedStyle(sec).backgroundColor,
        scrollMarginTop: parseFloat(getComputedStyle(sec).scrollMarginTop),
        gapAbove: prev ? Math.abs(secRect.top - prev.getBoundingClientRect().bottom) : 0,
        gapBelow: footer ? Math.abs(footer.getBoundingClientRect().top - secRect.bottom) : 0,
        h2Count: sec.querySelectorAll('h2').length,
        headingText: heading.textContent?.trim(),
        gridColumnsCount: getComputedStyle(grid).gridTemplateColumns.split(' ').length,
        leftRightSideBySide: leftRect.right <= rightRect.left,
        chipVisible: Boolean(chip),
        chipHref: chip?.getAttribute('href'),
        chipImgLoaded: Boolean(chipImg && chipImg.complete && chipImg.naturalWidth > 0),
        submitBorderRadius: getComputedStyle(submitBtn).borderRadius,
        submitBg: getComputedStyle(submitBtn).backgroundColor,
        overflow: document.documentElement.scrollWidth > document.documentElement.clientWidth,
      }
    })

    expect(desktopMetrics.bg).toBe('rgb(17, 17, 17)')
    expect(desktopMetrics.scrollMarginTop).toBeGreaterThan(0)
    expect(desktopMetrics.gapAbove).toBeLessThanOrEqual(1)
    expect(desktopMetrics.gapBelow).toBeLessThanOrEqual(1)
    expect(desktopMetrics.h2Count).toBe(1)
    expect(desktopMetrics.headingText).toBe('Contact')
    expect(desktopMetrics.gridColumnsCount).toBe(2)
    expect(desktopMetrics.leftRightSideBySide).toBe(true)
    expect(desktopMetrics.chipVisible).toBe(true)
    expect(desktopMetrics.chipHref).toMatch(/^mailto:/)
    expect(desktopMetrics.chipImgLoaded).toBe(true)
    expect(desktopMetrics.submitBorderRadius).toBe('4px')
    expect(desktopMetrics.submitBg).toBe('rgba(0, 0, 0, 0)')
    expect(desktopMetrics.overflow).toBe(false)

    // Hover & focus diagonal arrow swap on submit button
    const submitBtn = contact.locator('button[type="submit"]')
    const arrowIn = submitBtn.locator('.pricing-cta-arrow--in')
    const arrowOut = submitBtn.locator('.pricing-cta-arrow--out')
    expect(await arrowIn.evaluate((el) => getComputedStyle(el).opacity)).toBe('0')

    await submitBtn.hover()
    await page.waitForTimeout(350)
    expect(Number(await arrowIn.evaluate((el) => getComputedStyle(el).opacity))).toBeGreaterThan(
      0.9
    )
    expect(Number(await arrowOut.evaluate((el) => getComputedStyle(el).opacity))).toBeLessThan(0.1)

    await page.mouse.move(10, 10)
    await submitBtn.focus()
    await page.waitForTimeout(350)
    expect(Number(await arrowIn.evaluate((el) => getComputedStyle(el).opacity))).toBeGreaterThan(
      0.9
    )

    // 2. Tablet 768x1024
    await page.setViewportSize({ width: 768, height: 1024 })
    await page.waitForTimeout(200)
    const tabletMetrics = await page.evaluate(() => {
      const sec = document.getElementById('contact')!
      const left = sec.querySelector('.contact-left') as HTMLElement
      const right = sec.querySelector('.contact-right') as HTMLElement
      const heading = sec.querySelector('#contact-heading') as HTMLElement
      return {
        sideBySide: left.getBoundingClientRect().right <= right.getBoundingClientRect().left,
        headingHeight: heading.getBoundingClientRect().height,
        overflow: document.documentElement.scrollWidth > document.documentElement.clientWidth,
      }
    })
    expect(tabletMetrics.sideBySide).toBe(true)
    expect(tabletMetrics.overflow).toBe(false)

    // 3. Mobile 360x800 (single column, zero overflow)
    await page.setViewportSize({ width: 360, height: 800 })
    await page.waitForTimeout(200)
    const mobileMetrics = await page.evaluate(() => {
      const sec = document.getElementById('contact')!
      const left = sec.querySelector('.contact-left') as HTMLElement
      const right = sec.querySelector('.contact-right') as HTMLElement
      const leftRect = left.getBoundingClientRect()
      const rightRect = right.getBoundingClientRect()
      return {
        stackedVertically:
          Math.abs(leftRect.left - rightRect.left) <= 2 && leftRect.bottom <= rightRect.top,
        overflow: document.documentElement.scrollWidth > document.documentElement.clientWidth,
      }
    })
    expect(mobileMetrics.stackedVertically).toBe(true)
    expect(mobileMetrics.overflow).toBe(false)

    // 4. Validation error & mocked successful submission
    await page.setViewportSize({ width: 1440, height: 900 })
    await submitBtn.click()
    const errAlert = contact.getByRole('alert')
    await expect(errAlert).toBeVisible()
    await expect(errAlert).toHaveAttribute('aria-live', 'polite')

    await page.route('**/api/contact', async (route) => {
      if (route.request().method() === 'POST') {
        await route.fulfill({
          status: 201,
          contentType: 'application/json',
          body: JSON.stringify({
            ok: true,
            leadId: '00000000-0000-0000-0000-000000000001',
            adminDeliveryStatus: 'sent',
            confirmationDeliveryStatus: 'sent',
          }),
        })
      } else {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({ formToken: '1700000001000.mocktoken' }),
        })
      }
    })

    await contact.getByLabel('Name').fill('Ada Lovelace')
    await contact.getByLabel('Email').fill('ada@example.com')
    await contact.getByLabel('Project Type').fill('Web Design')
    await contact
      .getByLabel('Message')
      .fill('We need a full redesign and engineering build for our flagship product.')
    await submitBtn.click()

    const statusMsg = contact.getByRole('status')
    await expect(statusMsg).toBeVisible()
    await expect(statusMsg).toHaveAttribute('aria-live', 'polite')
    await expect(statusMsg).toContainText('Thank you')

    expect(errors).toEqual([])
  })

  test('hides contact chip with no gap when contactEmail is empty in site settings', async ({
    page,
    request,
  }) => {
    const health = await request.get('/api/health')
    const adminEmail = process.env.ADMIN_EMAIL || 'admin@stimsolutions.local'
    const adminPassword = process.env.ADMIN_PASSWORD
    test.skip(!health.ok() || !adminPassword, 'Skipped without DB or admin password')

    const origSettings = (
      await db.select().from(siteSettings).where(eq(siteSettings.id, 1)).limit(1)
    )[0]
    test.skip(!origSettings, 'Skipped without seeded site_settings')

    const startedAt = new Date()

    try {
      await page.goto('/login')
      await page.getByLabel('Email').fill(adminEmail)
      await page.getByLabel('Password').fill(adminPassword!)
      await page.getByRole('button', { name: /sign in/i }).click()
      await page.waitForURL(/\/admin/)

      // Clear contactEmail in DB and cycle a section visibility switch to trigger Next.js CACHE_TAGS.SETTINGS revalidation
      await db.update(siteSettings).set({ contactEmail: '' }).where(eq(siteSettings.id, 1))
      await page.goto('/admin/settings')
      const projectsSwitch = page.getByTestId('section-switch-projects')
      const wasChecked = (await projectsSwitch.getAttribute('aria-checked')) === 'true'
      await projectsSwitch.click()
      if (wasChecked) {
        await page.getByTestId('confirm-hide-section-btn').click()
      }
      await expect(page.getByTestId('section-visibility-toast')).toBeVisible({ timeout: 10000 })

      await page.setViewportSize({ width: 1440, height: 900 })
      await page.goto('/', { waitUntil: 'networkidle' })
      await expect(page.locator('#contact [data-testid="contact-email-chip"]')).toHaveCount(0)

      const leftHasOnlyHeading = await page.evaluate(() => {
        const left = document.querySelector('#contact .contact-left')
        return left ? left.children.length === 1 : false
      })
      expect(leftHasOnlyHeading).toBe(true)
    } finally {
      if (origSettings) {
        await db
          .update(siteSettings)
          .set({
            contactEmail: origSettings.contactEmail,
            sectionVisibility: origSettings.sectionVisibility,
          })
          .where(eq(siteSettings.id, 1))
        await page.goto('/admin/settings')
        await page.getByLabel('Contact Email').fill(origSettings.contactEmail)
        await page
          .getByRole('button', { name: /save settings/i })
          .first()
          .click()
        await expect(page.getByText(/site settings saved/i)).toBeVisible({ timeout: 10000 })

        // Re-warm public home & /projects cache with restored settings before next suite
        await page.goto('/', { waitUntil: 'networkidle' })
        if (origSettings.contactEmail.trim()) {
          await expect(page.locator('#contact [data-testid="contact-email-chip"]')).toBeVisible()
        }

        // Clean up test audit entries created during this test
        const recent = await db
          .select({ id: auditLogs.id, createdAt: auditLogs.createdAt })
          .from(auditLogs)
          .where(and(eq(auditLogs.entityType, 'site_settings'), eq(auditLogs.entityId, '1')))
          .orderBy(desc(auditLogs.createdAt))
          .limit(5)
        for (const row of recent) {
          if (row.createdAt >= startedAt) {
            await db.delete(auditLogs).where(eq(auditLogs.id, row.id))
          }
        }
      }
    }
  })
})
