import { test, expect } from '@playwright/test'

test.describe('Start a Project modal dialog', () => {
  test('opens from triggers and #start-project hash, traps & returns focus, validates, preserves draft, and submits at 1440px & 360px', async ({
    browser,
    page,
    request,
  }) => {
    const health = await request.get('/api/health')
    test.skip(!health.ok(), 'Skipped when database is not configured')

    const errors: string[] = []
    let allow429Error = false
    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        const txt = msg.text()
        if (allow429Error && txt.includes('status of 429')) return
        errors.push(txt)
      }
    })

    // 1. Desktop 1440px: triggers keep href="#contact" and open dialog without scrolling
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto('/', { waitUntil: 'networkidle' })
    await page.evaluate(() => document.fonts.ready)

    const navTrigger = page.locator('#site-header').getByRole('link', { name: 'Start a Project' })
    await expect(navTrigger).toHaveAttribute('href', '#contact')
    await navTrigger.hover()
    await page.waitForTimeout(200)

    const scrollBefore = await page.evaluate(() => window.scrollY)
    await navTrigger.click()

    const dialog = page.getByRole('dialog', { name: 'Start a Project' })
    await expect(dialog).toBeVisible()
    await expect(page).toHaveURL(/#start-project$/)
    expect(await page.evaluate(() => window.scrollY)).toBe(scrollBefore)

    // Background landmarks inert + scroll locked
    const lockState = await page.evaluate(() => ({
      htmlOverflow: document.documentElement.style.overflow,
      mainInert: (document.querySelector('main') as HTMLElement)?.inert === true,
      headerInert: (document.querySelector('header') as HTMLElement)?.inert === true,
    }))
    expect(lockState.htmlOverflow).toBe('hidden')
    expect(lockState.mainInert).toBe(true)
    expect(lockState.headerInert).toBe(true)

    // Focus trap stays inside panel on Tab / Shift+Tab
    for (let i = 0; i < 12; i++) {
      await page.keyboard.press('Tab')
      const inside = await page.evaluate(() =>
        Boolean(document.querySelector('.start-project-panel')?.contains(document.activeElement))
      )
      expect(inside).toBe(true)
    }

    // Escape closes dialog, removes hash, and returns focus to trigger
    await page.keyboard.press('Escape')
    await expect(dialog).toHaveCount(0)
    await expect(page).not.toHaveURL(/#start-project/)
    await expect(navTrigger).toBeFocused()

    // Overlay menu Start a Project trigger also opens dialog cleanly
    await page.getByRole('button', { name: /open navigation menu/i }).click()
    await page.locator('#site-nav-dialog').getByRole('link', { name: 'Start a Project' }).click()
    await expect(dialog).toBeVisible()
    await page.getByRole('button', { name: 'Close' }).click()
    await expect(dialog).toHaveCount(0)

    // Reopen from navbar and step through with progress underline & validation
    await navTrigger.click()
    await expect(dialog).toBeVisible()

    const getScaleX = async () =>
      page.locator('.start-project-progress-bar').evaluate((el) => {
        const m = getComputedStyle(el).transform
        if (!m || m === 'none') return 1
        const match = m.match(/matrix\(([^,]+)/)
        return match ? Number(match[1]) : 0
      })

    expect(await getScaleX()).toBeCloseTo(0.2, 1)

    // Multi-select chips on Step 1
    const firstChip = dialog.locator('.start-project-chip').first()
    const firstChipText = (await firstChip.textContent())!.trim()
    await firstChip.click()
    await dialog.getByRole('button', { name: 'Other' }).click()

    // Scrim click when dirty asks confirmation -> Keep Editing
    await page.locator('.start-project-scrim').click({ position: { x: 10, y: 10 } })
    await expect(dialog.getByRole('alertdialog', { name: 'Discard draft' })).toBeVisible()
    await dialog.getByRole('button', { name: 'Keep Editing' }).click()

    // Close with CANCEL keeps typed draft in memory (not localStorage)
    await dialog.getByRole('button', { name: 'CANCEL' }).click()
    await expect(dialog).toHaveCount(0)
    const lsKeys = await page.evaluate(() => Object.keys(localStorage))
    expect(
      lsKeys.some((k) => k.toLowerCase().includes('start') || k.toLowerCase().includes('lead'))
    ).toBe(false)

    // Reopen preserves chip selection in memory
    await navTrigger.click()
    await expect(dialog).toBeVisible()
    await expect(firstChip).toHaveAttribute('aria-pressed', 'true')

    // Advance Step 1 -> Step 2
    await dialog.getByRole('button', { name: 'NEXT' }).click()
    await page.waitForTimeout(260)
    expect(await getScaleX()).toBeCloseTo(0.4, 1)

    // Empty name validation error
    await dialog.getByRole('button', { name: 'NEXT' }).click()
    await expect(dialog.getByRole('alert')).toContainText('Please enter your name')

    const nameInput = dialog.getByLabel("What's your name?")
    await nameInput.fill('Ada Lovelace')
    await nameInput.press('Enter')
    await page.waitForTimeout(260)
    expect(await getScaleX()).toBeCloseTo(0.6, 1)

    // Step 3 (Email)
    const emailInput = dialog.getByLabel('Your email')
    await emailInput.fill('ada@example.com')
    await emailInput.press('Enter')
    await page.waitForTimeout(260)
    expect(await getScaleX()).toBeCloseTo(0.8, 1)

    // Step 4 (Company)
    const companyInput = dialog.getByLabel(/What is your company's name\?/i)
    await companyInput.fill('Analytical Engines')
    await companyInput.press('Enter')
    await page.waitForTimeout(260)
    expect(await getScaleX()).toBeCloseTo(1, 1)

    // Clicking an earlier reached step re-activates it
    await nameInput.click()
    await page.waitForTimeout(250)
    expect(await getScaleX()).toBeCloseTo(0.4, 1)
    await dialog.getByLabel('What should we know?').click()
    await page.waitForTimeout(250)
    expect(await getScaleX()).toBeCloseTo(1, 1)

    // Step 5 (Message) + mock /api/contact for rate-limit error then success
    await dialog
      .getByLabel('What should we know?')
      .fill('We are planning a custom platform launch in Q2.')

    let postCalls = 0
    let capturedBody: Record<string, unknown> | null = null
    await page.route('**/api/contact', async (route) => {
      if (route.request().method() === 'POST') {
        postCalls += 1
        capturedBody = JSON.parse(route.request().postData() || '{}') as Record<string, unknown>
        if (postCalls === 1) {
          await route.fulfill({
            status: 429,
            contentType: 'application/json',
            body: JSON.stringify({
              error: 'Too many enquiries submitted recently. Please try again later.',
            }),
          })
          return
        }
        await route.fulfill({
          status: 201,
          contentType: 'application/json',
          body: JSON.stringify({
            ok: true,
            leadId: '00000000-0000-0000-0000-000000000002',
            adminDeliveryStatus: 'sent',
            confirmationDeliveryStatus: 'sent',
          }),
        })
      } else {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({ formToken: '1700000002000.mocktoken' }),
        })
      }
    })

    // First SEND simulates 429 rate-limit error
    allow429Error = true
    await dialog.getByRole('button', { name: 'SEND' }).click()
    await expect(dialog.getByRole('alert')).toContainText('Too many enquiries submitted recently')
    allow429Error = false

    // Second SEND succeeds and sends chips + company
    await dialog.getByRole('button', { name: 'SEND' }).click()
    await expect(dialog.getByRole('status')).toContainText('Thank you')
    expect(capturedBody).toMatchObject({
      name: 'Ada Lovelace',
      email: 'ada@example.com',
      company: 'Analytical Engines',
      projectType: `${firstChipText}, Other`,
      message: 'We are planning a custom platform launch in Q2.',
    })

    await dialog.getByRole('button', { name: 'CLOSE', exact: true }).click()
    await expect(dialog).toHaveCount(0)

    // 2. Hash opens dialog directly on page load + 360px full-height sheet with zero overflow
    await page.setViewportSize({ width: 360, height: 800 })
    await page.goto('/#start-project', { waitUntil: 'networkidle' })
    const mobileDialog = page.getByRole('dialog', { name: 'Start a Project' })
    await expect(mobileDialog).toBeVisible()
    await page.waitForTimeout(300)

    const mobileMetrics = await page.evaluate(() => {
      const panel = document.querySelector('.start-project-panel') as HTMLElement
      const rect = panel.getBoundingClientRect()
      return {
        width: Math.round(rect.width),
        height: Math.round(rect.height),
        overflow: document.documentElement.scrollWidth > document.documentElement.clientWidth,
      }
    })
    expect(mobileMetrics.width).toBe(360)
    expect(mobileMetrics.height).toBeGreaterThanOrEqual(790)
    expect(mobileMetrics.overflow).toBe(false)

    // 3. Reduced motion: panel opens without scale transform
    const rmCtx = await browser.newContext({
      viewport: { width: 1440, height: 900 },
      reducedMotion: 'reduce',
    })
    const rmPage = await rmCtx.newPage()
    await rmPage.goto('/#start-project', { waitUntil: 'networkidle' })
    await expect(rmPage.getByRole('dialog', { name: 'Start a Project' })).toBeVisible()
    const rmTransform = await rmPage
      .locator('.start-project-panel')
      .evaluate((el) => getComputedStyle(el).transform)
    expect(rmTransform).toBe('none')
    await rmCtx.close()

    expect(errors).toEqual([])
  })
})
