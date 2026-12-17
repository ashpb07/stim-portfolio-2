import { test, expect } from '@playwright/test'
import { and, desc, eq } from 'drizzle-orm'
import { auditLogs, db, siteSettings } from '../../src/db'

test.describe.configure({ mode: 'serial' })

test.describe('Contact section (#contact) redesign', () => {
  test('renders reference layout at 1440px, 768px & 360px, hides inline form, swaps diagonal arrow, and submits through Start a Project modal', async ({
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
    await page.waitForTimeout(450)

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
      const startBtn = sec.querySelector('[data-testid="contact-start-project-btn"]') as HTMLElement
      const emailBtn = sec.querySelector(
        '[data-testid="contact-email-us-btn"]'
      ) as HTMLElement | null

      const secRect = sec.getBoundingClientRect()
      const leftRect = left.getBoundingClientRect()
      const rightRect = right.getBoundingClientRect()
      const startRect = startBtn.getBoundingClientRect()
      const emailRect = emailBtn?.getBoundingClientRect()

      return {
        bg: getComputedStyle(sec).backgroundColor,
        scrollMarginTop: parseFloat(getComputedStyle(sec).scrollMarginTop),
        gapAbove: prev ? Math.abs(secRect.top - prev.getBoundingClientRect().bottom) : 0,
        gapBelow: footer ? Math.abs(footer.getBoundingClientRect().top - secRect.bottom) : 0,
        h2Count: sec.querySelectorAll('h2').length,
        formCount: sec.querySelectorAll('form').length,
        inputCount: sec.querySelectorAll('input, textarea').length,
        headingText: heading.textContent?.trim(),
        gridColumnsCount: getComputedStyle(grid).gridTemplateColumns.split(' ').length,
        leftRightSideBySide: leftRect.right <= rightRect.left + 1,
        rightStartsRatio: rightRect.left / window.innerWidth,
        chipVisible: Boolean(chip),
        chipHref: chip?.getAttribute('href'),
        chipImgLoaded: Boolean(chipImg && chipImg.complete && chipImg.naturalWidth > 0),
        startHref: startBtn.getAttribute('href'),
        emailHref: emailBtn?.getAttribute('href'),
        buttonsSideBySide:
          Boolean(emailRect) &&
          Math.abs(startRect.top - emailRect!.top) <= 4 &&
          startRect.right <= emailRect!.left,
        buttonRadius: getComputedStyle(startBtn).borderRadius,
        overflow: document.documentElement.scrollWidth > document.documentElement.clientWidth,
      }
    })

    expect(desktopMetrics.bg).toBe('rgb(17, 17, 17)')
    expect(desktopMetrics.scrollMarginTop).toBeGreaterThan(0)
    expect(desktopMetrics.gapAbove).toBeLessThanOrEqual(1)
    expect(desktopMetrics.gapBelow).toBeLessThanOrEqual(1)
    expect(desktopMetrics.h2Count).toBe(1)
    expect(desktopMetrics.formCount).toBe(0)
    expect(desktopMetrics.inputCount).toBe(0)
    expect(desktopMetrics.headingText).toBe('Contact')
    expect(desktopMetrics.gridColumnsCount).toBe(2)
    expect(desktopMetrics.leftRightSideBySide).toBe(true)
    expect(desktopMetrics.rightStartsRatio).toBeGreaterThan(0.52)
    expect(desktopMetrics.rightStartsRatio).toBeLessThan(0.6)
    expect(desktopMetrics.chipVisible).toBe(true)
    expect(desktopMetrics.chipHref).toMatch(/^mailto:/)
    expect(desktopMetrics.chipImgLoaded).toBe(true)
    expect(desktopMetrics.startHref).toBe('#contact')
    expect(desktopMetrics.emailHref).toMatch(/^mailto:/)
    expect(desktopMetrics.buttonsSideBySide).toBe(true)
    expect(desktopMetrics.buttonRadius).toBe('4px')
    expect(desktopMetrics.overflow).toBe(false)

    // Hover & focus diagonal arrow swap on Start a Project button
    const startBtn = contact.locator('[data-testid="contact-start-project-btn"]')
    const arrowIn = startBtn.locator('.pricing-cta-arrow--in')
    const arrowOut = startBtn.locator('.pricing-cta-arrow--out')
    expect(await arrowIn.evaluate((el) => getComputedStyle(el).opacity)).toBe('0')

    await startBtn.hover()
    await page.waitForTimeout(350)
    expect(Number(await arrowIn.evaluate((el) => getComputedStyle(el).opacity))).toBeGreaterThan(
      0.9
    )
    expect(Number(await arrowOut.evaluate((el) => getComputedStyle(el).opacity))).toBeLessThan(0.1)

    await page.mouse.move(10, 10)
    await startBtn.focus()
    await page.waitForTimeout(350)
    expect(Number(await arrowIn.evaluate((el) => getComputedStyle(el).opacity))).toBeGreaterThan(
      0.9
    )

    // 2. Tablet 768x1024 (< 900px stacks into 1 column, side padding 20px, buttons side-by-side)
    await page.setViewportSize({ width: 768, height: 1024 })
    await page.waitForTimeout(200)
    const tabletMetrics = await page.evaluate(() => {
      const sec = document.getElementById('contact')!
      const left = sec.querySelector('.contact-left') as HTMLElement
      const right = sec.querySelector('.contact-right') as HTMLElement
      const leftRect = left.getBoundingClientRect()
      const rightRect = right.getBoundingClientRect()
      const startBtn = sec.querySelector('[data-testid="contact-start-project-btn"]') as HTMLElement
      const emailBtn = sec.querySelector(
        '[data-testid="contact-email-us-btn"]'
      ) as HTMLElement | null
      return {
        paddingLeft: getComputedStyle(sec).paddingLeft,
        stackedVertically:
          Math.abs(leftRect.left - rightRect.left) <= 2 && leftRect.bottom <= rightRect.top,
        buttonsSideBySide:
          Boolean(emailBtn) &&
          Math.abs(startBtn.getBoundingClientRect().top - emailBtn!.getBoundingClientRect().top) <=
            4,
        overflow: document.documentElement.scrollWidth > document.documentElement.clientWidth,
      }
    })
    expect(tabletMetrics.paddingLeft).toBe('20px')
    expect(tabletMetrics.stackedVertically).toBe(true)
    expect(tabletMetrics.buttonsSideBySide).toBe(true)
    expect(tabletMetrics.overflow).toBe(false)

    // 3. Mobile 360x800 (single column, buttons stacked full-width, zero overflow)
    await page.setViewportSize({ width: 360, height: 800 })
    await page.waitForTimeout(200)
    const mobileMetrics = await page.evaluate(() => {
      const sec = document.getElementById('contact')!
      const left = sec.querySelector('.contact-left') as HTMLElement
      const right = sec.querySelector('.contact-right') as HTMLElement
      const startBtn = sec.querySelector('[data-testid="contact-start-project-btn"]') as HTMLElement
      const emailBtn = sec.querySelector(
        '[data-testid="contact-email-us-btn"]'
      ) as HTMLElement | null
      const leftRect = left.getBoundingClientRect()
      const rightRect = right.getBoundingClientRect()
      return {
        paddingLeft: getComputedStyle(sec).paddingLeft,
        stackedVertically:
          Math.abs(leftRect.left - rightRect.left) <= 2 && leftRect.bottom <= rightRect.top,
        buttonsStackedFullWidth:
          Boolean(emailBtn) &&
          startBtn.getBoundingClientRect().bottom <= emailBtn!.getBoundingClientRect().top &&
          startBtn.getBoundingClientRect().width >= 300,
        overflow: document.documentElement.scrollWidth > document.documentElement.clientWidth,
      }
    })
    expect(mobileMetrics.paddingLeft).toBe('20px')
    expect(mobileMetrics.stackedVertically).toBe(true)
    expect(mobileMetrics.buttonsStackedFullWidth).toBe(true)
    expect(mobileMetrics.overflow).toBe(false)

    // 4. Clicking #contact Start a Project opens StartProjectDialog and submits full lead (email/API mocked)
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.waitForTimeout(200)

    let capturedBody: Record<string, unknown> | null = null
    await page.route('**/api/contact', async (route) => {
      if (route.request().method() === 'POST') {
        capturedBody = JSON.parse(route.request().postData() || '{}') as Record<string, unknown>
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

    await startBtn.click()
    const dialog = page.getByRole('dialog', { name: 'Start a Project' })
    await expect(dialog).toBeVisible()

    await dialog.getByRole('button', { name: 'Other', exact: true }).click()
    await dialog.getByRole('button', { name: 'NEXT' }).click()

    await dialog.getByLabel("What's your name?").fill('Ada Lovelace')
    await dialog.getByRole('button', { name: 'NEXT' }).click()

    await dialog.getByLabel('Your email').fill('ada@example.com')
    await dialog.getByRole('button', { name: 'NEXT' }).click()

    await dialog.getByRole('button', { name: 'NEXT' }).click() // optional company

    await dialog
      .getByLabel('What should we know?')
      .fill('End-to-end contact CTA to StartProjectDialog submission check.')
    await dialog.getByRole('button', { name: 'SEND' }).click()

    const statusEl = dialog.getByRole('status')
    await expect(statusEl).toBeVisible({ timeout: 10000 })
    await expect(statusEl).toContainText('Thank you')
    expect(capturedBody).toMatchObject({
      name: 'Ada Lovelace',
      email: 'ada@example.com',
      projectType: 'Other',
      message: 'End-to-end contact CTA to StartProjectDialog submission check.',
    })

    await dialog.getByRole('button', { name: 'CLOSE', exact: true }).click()
    await expect(dialog).toHaveCount(0)

    expect(errors).toEqual([])
  })

  test('hides contact chip and Email us button with no gap when contactEmail is empty in site settings', async ({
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
      await expect(page.locator('#contact [data-testid="contact-email-us-btn"]')).toHaveCount(0)
      await expect(page.locator('#contact [data-testid="contact-start-project-btn"]')).toBeVisible()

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
          await expect(page.locator('#contact [data-testid="contact-email-us-btn"]')).toBeVisible()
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
