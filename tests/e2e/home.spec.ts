import { test, expect } from '@playwright/test'

test.describe('Public pages & responsiveness', () => {
  test('renders desktop home page and /projects without console errors or horizontal overflow', async ({
    page,
    request,
  }) => {
    const health = await request.get('/api/health')
    test.skip(!health.ok(), 'Skipped when database is not configured (e.g. secretless CI)')

    const errors: string[] = []
    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        errors.push(msg.text())
      }
    })

    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto('/')
    await expect(page.getByRole('heading', { name: /where tech meets creativity/i })).toBeVisible()
    await expect(page.getByRole('heading', { name: /^services$/i })).toBeVisible()

    // Removed hero elements stay absent cleanly
    await expect(page.getByLabel(/stim solutions penguin mascot/i)).toHaveCount(0)
    await expect(page.locator('.ticker-wrap')).toHaveCount(0)

    // Verify smooth anchor navigation (#services) still scrolls cleanly
    await page.getByRole('link', { name: /explore services/i }).click()
    await expect
      .poll(async () => page.evaluate(() => window.scrollY), { timeout: 3000 })
      .toBeGreaterThan(200)

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth
    )
    expect(overflow).toBe(false)
    expect(errors).toEqual([])

    await page.goto('/projects')
    await expect(page.getByRole('heading', { name: 'Case Studies', exact: true })).toBeVisible()
    await expect(page.getByRole('heading', { name: /case studies coming soon/i })).toBeVisible()

    await page.goto('/projects/non-existent-project-slug')
    await expect(page.getByRole('heading', { name: /project not found/i })).toBeVisible()
  })

  test('serves security headers, legal draft pages, robots.txt, and sitemap.xml without console errors', async ({
    page,
    request,
  }) => {
    const errors: string[] = []
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text())
    })

    const privacyRes = await page.goto('/privacy')
    expect(privacyRes?.headers()['content-security-policy']).toBeTruthy()
    expect(privacyRes?.headers()['x-content-type-options']).toBe('nosniff')
    expect(privacyRes?.headers()['x-frame-options']).toBe('DENY')
    await expect(page.getByText(/DRAFT — Pending Legal Review/i)).toBeVisible()

    await page.goto('/terms')
    await expect(page.getByText(/DRAFT — Pending Legal Review/i)).toBeVisible()

    const loginRes = await request.get('/login')
    expect(loginRes.headers()['x-robots-tag']).toContain('noindex')

    const robotsRes = await request.get('/robots.txt')
    expect(robotsRes.ok()).toBe(true)
    const robotsTxt = await robotsRes.text()
    expect(robotsTxt).toContain('Disallow: /admin')

    const sitemapRes = await request.get('/sitemap.xml')
    expect(sitemapRes.ok()).toBe(true)

    const manifestRes = await request.get('/manifest.webmanifest')
    expect(manifestRes.ok()).toBe(true)
    const manifestJson = (await manifestRes.json()) as {
      name: string
      icons: Array<{ src: string }>
    }
    expect(manifestJson.name).toBe('Stim Solutions')
    expect(manifestJson.icons.some((i) => i.src.includes('icon-512-maskable.png'))).toBe(true)

    for (const assetPath of [
      '/brand/generated/favicon.ico',
      '/brand/generated/icon-32.png',
      '/brand/generated/apple-touch-icon.png',
      '/brand/generated/og-image.png',
    ]) {
      const assetRes = await request.get(assetPath)
      expect(assetRes.ok()).toBe(true)
    }

    expect(errors).toEqual([])
  })

  test('renders mobile 360px layout without horizontal overflow and toggles mobile nav', async ({
    page,
    request,
  }) => {
    const health = await request.get('/api/health')
    test.skip(!health.ok(), 'Skipped when database is not configured (e.g. secretless CI)')

    await page.setViewportSize({ width: 360, height: 800 })
    await page.goto('/')

    const toggle = page.getByRole('button', { name: /open navigation menu/i })
    await expect(toggle).toBeVisible()
    await toggle.click()
    await expect(page.getByRole('navigation', { name: 'Mobile navigation' })).toBeVisible()

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth
    )
    expect(overflow).toBe(false)
  })

  test('runs WebGL fluid dye on hero headline hover and goes idle after fade-out', async ({
    page,
    request,
  }) => {
    test.setTimeout(30_000)
    const health = await request.get('/api/health')
    test.skip(!health.ok(), 'Skipped when database is not configured (e.g. secretless CI)')

    const errors: string[] = []
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text())
    })

    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto('/')

    const heading = page.getByRole('heading', { level: 1, name: /where tech meets creativity/i })
    await expect(heading).toBeVisible()
    await page.waitForTimeout(1000)

    const wrap = page.locator('.hero-headline-wrap')
    const engineType = await wrap.evaluate((el) => el.getAttribute('data-fluid-engine'))
    test.skip(
      engineType === 'css' || engineType === null,
      'Headless WebGL float rendering unavailable; skipping WebGL simulation assertions'
    )

    const canvas = page.getByTestId('hero-fluid-canvas')
    await expect(canvas).toBeAttached()
    await expect(wrap).toHaveAttribute('data-fluid-state', 'idle')

    const box = await heading.boundingBox()
    expect(box).not.toBeNull()
    if (!box) return

    // Fast diagonal sweep across both headline lines to inject velocity and pastel dye
    await page.mouse.move(box.x + box.width * 0.2, box.y + box.height * 0.28)
    await page.mouse.move(box.x + box.width * 0.8, box.y + box.height * 0.28, { steps: 10 })
    await page.mouse.move(box.x + box.width * 0.72, box.y + box.height * 0.76, { steps: 10 })
    await page.mouse.move(box.x + box.width * 0.18, box.y + box.height * 0.76, { steps: 10 })

    await expect(wrap).toHaveAttribute('data-fluid-state', 'active')

    // Move away and verify simulation naturally settles back to idle
    await page.mouse.move(10, 10)
    await expect(wrap).toHaveAttribute('data-fluid-state', 'idle', { timeout: 18_000 })

    expect(errors).toEqual([])
  })

  test('expands Services rows on desktop hover & keyboard focus and toggles on 360px tap', async ({
    page,
    request,
  }) => {
    const health = await request.get('/api/health')
    test.skip(!health.ok(), 'Skipped when database is not configured (e.g. secretless CI)')

    const errors: string[] = []
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text())
    })

    // 1. Desktop 1440px: hover and keyboard focus
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto('/')

    const servicesSection = page.locator('#services')
    await servicesSection.scrollIntoViewIfNeeded()

    const rows = servicesSection.locator('.service-row')
    await expect(rows.first()).toBeVisible()
    const rowCount = await rows.count()
    expect(rowCount).toBeGreaterThanOrEqual(2)

    const row1 = rows.nth(0)
    const row2 = rows.nth(1)
    const btn1 = row1.locator('button.service-row-trigger')
    const btn2 = row2.locator('button.service-row-trigger')

    await expect(btn1).toHaveAttribute('aria-expanded', 'false')

    // Hover row 1
    await row1.hover()
    await expect(btn1).toHaveAttribute('aria-expanded', 'true')
    await expect(row1).toHaveAttribute('data-expanded', 'true')
    await expect(btn2).toHaveAttribute('aria-expanded', 'false')

    // Move to row 2 -> row 1 collapses, row 2 expands
    await row2.hover()
    await expect(btn1).toHaveAttribute('aria-expanded', 'false')
    await expect(btn2).toHaveAttribute('aria-expanded', 'true')

    // Move off the services list -> everything collapses
    await servicesSection.locator('h2').hover()
    await expect(btn1).toHaveAttribute('aria-expanded', 'false')
    await expect(btn2).toHaveAttribute('aria-expanded', 'false')

    // Keyboard focus expands row 1 and Tab / focus on row 2 switches expansion
    await btn1.focus()
    await expect(btn1).toHaveAttribute('aria-expanded', 'true')
    await btn2.focus()
    await expect(btn1).toHaveAttribute('aria-expanded', 'false')
    await expect(btn2).toHaveAttribute('aria-expanded', 'true')

    const desktopOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth
    )
    expect(desktopOverflow).toBe(false)

    // 2. Mobile 360px: tap accordion behavior without overflow
    await page.setViewportSize({ width: 360, height: 800 })
    await page.goto('/')
    await page.locator('#services').scrollIntoViewIfNeeded()

    const mRow1 = page.locator('#services .service-row').nth(0)
    const mRow2 = page.locator('#services .service-row').nth(1)
    const mBtn1 = mRow1.locator('button.service-row-trigger')
    const mBtn2 = mRow2.locator('button.service-row-trigger')

    await mBtn1.click()
    await expect(mBtn1).toHaveAttribute('aria-expanded', 'true')
    await expect(mBtn2).toHaveAttribute('aria-expanded', 'false')

    await mBtn2.click()
    await expect(mBtn1).toHaveAttribute('aria-expanded', 'false')
    await expect(mBtn2).toHaveAttribute('aria-expanded', 'true')

    await mBtn2.click()
    await expect(mBtn2).toHaveAttribute('aria-expanded', 'false')

    const mobileOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth
    )
    expect(mobileOverflow).toBe(false)
    expect(errors).toEqual([])
  })

  test('hides timeline when draft and reveals staggered grid & 360px vertical layout when published', async ({
    page,
    request,
  }) => {
    const health = await request.get('/api/health')
    test.skip(!health.ok(), 'Skipped when database is not configured (e.g. secretless CI)')

    const adminEmail = process.env.ADMIN_EMAIL
    const adminPassword = process.env.ADMIN_PASSWORD
    test.skip(!adminEmail || !adminPassword, 'Skipped without ADMIN_EMAIL/ADMIN_PASSWORD')

    const errors: string[] = []
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text())
    })

    // 1. Default seeded state has draft steps only -> #process hidden cleanly
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto('/')
    await expect(page.locator('#process')).toHaveCount(0)

    // 2. Log into admin and temporarily publish first 2 steps
    await page.goto('/login')
    await page.getByLabel('Email').fill(adminEmail!)
    await page.getByLabel('Password').fill(adminPassword!)
    await page.getByRole('button', { name: /sign in/i }).click()
    await expect(page).toHaveURL(/\/admin/)

    await page.goto('/admin/process')
    await expect(page.getByRole('heading', { name: /project timeline/i })).toBeVisible()

    const initialPublished = await page.getByRole('button', { name: /^Unpublish$/ }).count()
    const publishButtons = page.getByRole('button', { name: /^Publish$/ })
    const publishedCountHere = Math.min(2, await publishButtons.count())
    for (let i = 0; i < publishedCountHere; i++) {
      await page
        .getByRole('button', { name: /^Publish$/ })
        .first()
        .click()
      await expect(page.getByRole('button', { name: /^Unpublish$/ })).toHaveCount(
        initialPublished + i + 1
      )
    }
    const totalPublished = initialPublished + publishedCountHere

    try {
      // 3. Verify 1440px DOM placement right after Services + pinned sticky reveal at 0%, 50%, 100%, unpin, and reverse
      await page.setViewportSize({ width: 1440, height: 900 })
      await page.goto('/')

      const processSection = page.locator('#process')
      await expect(processSection).toBeAttached()
      await expect(
        page.getByRole('heading', { level: 2, name: /how the work gets done/i })
      ).toBeVisible()
      await expect(processSection.locator('ol.process-steps-list li')).toHaveCount(totalPublished)

      const isDirectlyAfterServices = await page.evaluate(() => {
        const services = document.getElementById('services')
        const process = document.getElementById('process')
        return Boolean(services && process && services.nextElementSibling === process)
      })
      expect(isDirectlyAfterServices).toBe(true)

      const trackBox = await processSection.boundingBox()
      expect(trackBox).not.toBeNull()
      if (!trackBox) return

      const stickyFrame = processSection.locator('.process-sticky')
      const firstPillWord = processSection
        .locator('ol.process-steps-list li')
        .first()
        .locator('.process-phase-pill .scroll-reveal-word')
        .first()
      const firstTitleWord = processSection
        .locator('ol.process-steps-list li')
        .first()
        .locator('.process-step-title .scroll-reveal-word')
        .first()
      const lastTitleWord = processSection
        .locator('ol.process-steps-list li')
        .last()
        .locator('.process-step-title .scroll-reveal-word')
        .last()
      const lastCardSurface = processSection
        .locator('ol.process-steps-list li')
        .last()
        .locator('.process-card-surface')
      const headingDoneWord = processSection.locator('.process-title .scroll-reveal-word').last()
      const headingBoltIcon = processSection.locator(
        '.process-title .scroll-reveal-icon-slot > span'
      )

      const readColorAlpha = (el: Element) => {
        const c = getComputedStyle(el).color
        const m = c.match(/rgba?\([^,]+,[^,]+,[^,]+(?:,\s*([0-9.]+))?\)/i)
        if (!m) return 1
        return m[1] !== undefined ? Number(m[1]) : 1
      }

      // 0% of track: pinned at top = 0, words start dim, cards are empty outlines, inline icon hidden
      await page.evaluate((y) => window.scrollTo({ top: y, behavior: 'instant' }), trackBox.y)
      await page.waitForTimeout(450)
      const stickyTopAtZero = await stickyFrame.evaluate((el) => el.getBoundingClientRect().top)
      expect(Math.abs(stickyTopAtZero)).toBeLessThanOrEqual(2)
      await expect.poll(async () => await lastTitleWord.evaluate(readColorAlpha)).toBeLessThan(0.4)
      await expect
        .poll(async () =>
          Number(await lastCardSurface.evaluate((el) => getComputedStyle(el).opacity))
        )
        .toBeLessThan(0.15)
      await expect
        .poll(async () =>
          Number(await headingBoltIcon.evaluate((el) => getComputedStyle(el).opacity))
        )
        .toBeLessThan(0.2)

      // Verify zero emoji glyphs or gradients inside #process inline icon slots
      const badIconsCount = await processSection
        .locator('[data-icon-slot="true"] linearGradient, [data-icon-slot="true"] img')
        .count()
      expect(badIconsCount).toBe(0)

      // 50% of track: still pinned (top ≈ 0), heading & first pill lit, first title starting while last step trails dim
      const scrollableSpan = Math.max(200, trackBox.height - 900)
      await page.evaluate(
        (y) => window.scrollTo({ top: y, behavior: 'instant' }),
        trackBox.y + scrollableSpan * 0.5
      )
      await page.waitForTimeout(600)
      const stickyTopAtHalf = await stickyFrame.evaluate((el) => el.getBoundingClientRect().top)
      expect(Math.abs(stickyTopAtHalf)).toBeLessThanOrEqual(2)
      await expect
        .poll(async () => await headingDoneWord.evaluate(readColorAlpha))
        .toBeGreaterThan(0.95)
      await expect
        .poll(async () => await firstPillWord.evaluate(readColorAlpha))
        .toBeGreaterThan(0.75)
      await expect
        .poll(async () => await firstTitleWord.evaluate(readColorAlpha))
        .toBeGreaterThan(0.28)
      await expect.poll(async () => await lastTitleWord.evaluate(readColorAlpha)).toBeLessThan(0.32)

      // 100% of track: all words pure white, icons visible, cards filled
      await page.evaluate(
        (y) => window.scrollTo({ top: y, behavior: 'instant' }),
        trackBox.y + scrollableSpan
      )
      await page.waitForTimeout(800)
      await expect
        .poll(async () =>
          Number(await headingBoltIcon.evaluate((el) => getComputedStyle(el).opacity))
        )
        .toBeGreaterThan(0.95)
      await expect
        .poll(async () => await lastTitleWord.evaluate(readColorAlpha))
        .toBeGreaterThan(0.95)
      await expect
        .poll(async () =>
          Number(await lastCardSurface.evaluate((el) => getComputedStyle(el).opacity))
        )
        .toBeGreaterThan(0.95)

      // Unpinned after track ends: sticky container scrolls up past top edge
      await page.evaluate(
        (y) => window.scrollTo({ top: y, behavior: 'instant' }),
        trackBox.y + scrollableSpan + 350
      )
      await page.waitForTimeout(200)
      const stickyTopAfter = await stickyFrame.evaluate((el) => el.getBoundingClientRect().top)
      expect(stickyTopAfter).toBeLessThan(-100)

      // Scroll back up to 0% of track -> spring reverses cleanly
      await page.evaluate((y) => window.scrollTo({ top: y, behavior: 'instant' }), trackBox.y)
      await page.waitForTimeout(700)
      await expect.poll(async () => await lastTitleWord.evaluate(readColorAlpha)).toBeLessThan(0.4)

      const desktopOverflow = await page.evaluate(
        () => document.documentElement.scrollWidth > document.documentElement.clientWidth
      )
      expect(desktopOverflow).toBe(false)

      // 4. Verify 360px mobile (non-pinned vertical rail layout directly after Services, step reveal around screen middle)
      await page.setViewportSize({ width: 360, height: 800 })
      await page.goto('/')
      const mobileProcess = page.locator('#process')
      await expect(mobileProcess).toHaveAttribute('data-process-scroll', 'mobile-flow')
      const mobileStickyPos = await mobileProcess
        .locator('.process-sticky')
        .evaluate((el) => getComputedStyle(el).position)
      expect(mobileStickyPos).not.toBe('sticky')

      const isMobileAfterServices = await page.evaluate(() => {
        const services = document.getElementById('services')
        const process = document.getElementById('process')
        return Boolean(services && process && services.nextElementSibling === process)
      })
      expect(isMobileAfterServices).toBe(true)

      const mobileBox = await mobileProcess.boundingBox()
      expect(mobileBox).not.toBeNull()
      if (mobileBox) {
        const mFirstWord = mobileProcess
          .locator('ol.process-steps-list li')
          .first()
          .locator('.process-step-title .scroll-reveal-word')
          .first()
        const mLastWord = mobileProcess
          .locator('ol.process-steps-list li')
          .last()
          .locator('.process-step-title .scroll-reveal-word')
          .last()

        // 0% before #process enters middle -> steps dim
        await page.evaluate(
          (y) => window.scrollTo({ top: y, behavior: 'instant' }),
          Math.max(0, mobileBox.y - 780)
        )
        await page.waitForTimeout(500)
        await expect.poll(async () => await mLastWord.evaluate(readColorAlpha)).toBeLessThan(0.4)

        // ~50% through #process -> earlier step lit as it crosses screen middle
        await page.evaluate(
          (y) => window.scrollTo({ top: y, behavior: 'instant' }),
          mobileBox.y - 260
        )
        await page.waitForTimeout(700)
        await expect
          .poll(async () => await mFirstWord.evaluate(readColorAlpha))
          .toBeGreaterThan(0.6)

        // 100% past middle of last card -> last step lit cleanly
        await page.evaluate(
          (y) => window.scrollTo({ top: y, behavior: 'instant' }),
          mobileBox.y + Math.max(200, mobileBox.height - 320)
        )
        await page.waitForTimeout(800)
        await expect
          .poll(async () => await mLastWord.evaluate(readColorAlpha))
          .toBeGreaterThan(0.95)
      }

      const mobileOverflow = await page.evaluate(
        () => document.documentElement.scrollWidth > document.documentElement.clientWidth
      )
      expect(mobileOverflow).toBe(false)
    } finally {
      // Revert steps back to draft so seeded placeholder state stays clean
      await page.goto('/admin/process')
      while ((await page.getByRole('button', { name: /^Unpublish$/ }).count()) > 0) {
        const before = await page.getByRole('button', { name: /^Unpublish$/ }).count()
        await page
          .getByRole('button', { name: /^Unpublish$/ })
          .first()
          .click()
        await expect(page.getByRole('button', { name: /^Unpublish$/ })).toHaveCount(before - 1)
      }
    }

    expect(errors).toEqual([])
  })
})
