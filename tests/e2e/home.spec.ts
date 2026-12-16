import { test, expect } from '@playwright/test'
import { and, eq, inArray } from 'drizzle-orm'
import { db, media, processSteps, projectMedia, projects } from '../../src/db'

test.describe.configure({ mode: 'serial' })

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

    // Removed hero elements stay absent cleanly (including removed hero CTA buttons)
    await expect(page.getByLabel(/stim solutions penguin mascot/i)).toHaveCount(0)
    await expect(page.locator('.ticker-wrap')).toHaveCount(0)
    await expect(page.locator('#hero a, #hero button')).toHaveCount(0)
    await expect(page.locator('#hero .hero-bracket-label')).toHaveCount(1)

    // Keyboard order: first link is Skip to main content; tabbing past navbar MENU reaches a real visible control
    await page.keyboard.press('Tab')
    const firstFocusedCls = await page.evaluate(() => document.activeElement?.className ?? '')
    expect(firstFocusedCls).toContain('skip-link')
    await expect(page.locator('.skip-link')).toBeFocused()

    for (let step = 0; step < 12; step++) {
      await page.keyboard.press('Tab')
      const state = await page.evaluate(() => {
        const el = document.activeElement as HTMLElement | null
        if (!el) return null
        const r = el.getBoundingClientRect()
        return {
          inHeader: Boolean(el.closest('#site-header')),
          tag: el.tagName,
          visible: r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== 'hidden',
        }
      })
      if (state && !state.inHeader) {
        expect(state.tag === 'A' || state.tag === 'BUTTON').toBe(true)
        expect(state.visible).toBe(true)
        break
      }
    }

    // If Products collage is published, confirm no Start a Project button and clean pin/release
    if ((await page.locator('#products').count()) > 0) {
      await expect(
        page.locator('#products').getByRole('link', { name: /start a project/i })
      ).toHaveCount(0)
      await expect(page.locator('#products .products-cta-wrap')).toHaveCount(0)
      const absTop = await page.locator('#products').evaluate((el) => {
        return window.scrollY + el.getBoundingClientRect().top
      })
      await page.evaluate((y) => window.scrollTo({ top: y, behavior: 'instant' }), absTop + 120)
      await page.waitForTimeout(200)
      const stageTop = await page
        .locator('#products .products-sticky-stage')
        .evaluate((el) => el.getBoundingClientRect().top)
      expect(Math.abs(stageTop)).toBeLessThanOrEqual(2)
      await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }))
      await page.waitForTimeout(100)
    }

    // Clicking navbar Start a Project opens the Start a Project dialog instead of scrolling
    await page.locator('#site-header').getByRole('link', { name: 'Start a Project' }).click()
    const startDialog = page.getByRole('dialog', { name: 'Start a Project' })
    await expect(startDialog).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(startDialog).toHaveCount(0)

    // Verify smooth anchor navigation via overlay navigation Contact (#contact) still scrolls cleanly
    await page.getByRole('button', { name: /open navigation menu/i }).click()
    await page.locator('nav[aria-label="Overlay navigation"] a[href="#contact"]').click()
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
    const comingSoonHeading = page.getByRole('heading', { name: /case studies coming soon/i })
    const publishedCaseStudyLink = page.locator('a[href^="/projects/"]').first()
    await expect(comingSoonHeading.or(publishedCaseStudyLink)).toBeVisible()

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
    await expect(page.getByRole('dialog', { name: 'Site navigation' })).toBeVisible()
    await expect(page.getByRole('navigation', { name: 'Overlay navigation' })).toBeVisible()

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

  test('never splits words mid-word across 360px, 768px, and 1440px in Hero bracket label and About paragraphs', async ({
    page,
    request,
  }) => {
    test.setTimeout(60_000)
    const health = await request.get('/api/health')
    test.skip(!health.ok(), 'Skipped when database is not configured (e.g. secretless CI)')

    const errors: string[] = []
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text())
    })

    for (const vp of [
      { width: 360, height: 800 },
      { width: 768, height: 1024 },
      { width: 1440, height: 900 },
    ]) {
      await page.setViewportSize(vp)
      await page.goto('/')
      await page.evaluate(() => document.fonts.ready)
      await page.waitForTimeout(300)

      const heroLabelMetrics = await page.evaluate(() => {
        const el = document.querySelector('#hero .hero-bracket-label')
        if (!el) return null
        const cs = getComputedStyle(el)
        const fontSizePx = parseFloat(cs.fontSize)
        const words = Array.from(el.querySelectorAll('.bracket-label-word'))
        const wordSplitFailures: Array<{ word: string; lineCount: number }> = []
        for (const w of words) {
          const rects = Array.from(w.getClientRects())
          const uniqueLines = new Set(rects.map((r) => Math.round(r.top)))
          if (uniqueLines.size !== 1) {
            wordSplitFailures.push({ word: w.textContent ?? '', lineCount: uniqueLines.size })
          }
        }
        return {
          fontSizePx,
          overflowWrap: cs.overflowWrap,
          wordBreak: cs.wordBreak,
          textAlign: cs.textAlign,
          wordCount: words.length,
          wordSplitFailures,
        }
      })

      expect(heroLabelMetrics).not.toBeNull()
      expect(heroLabelMetrics!.wordCount).toBeGreaterThanOrEqual(3)
      expect(heroLabelMetrics!.wordSplitFailures).toEqual([])
      expect(heroLabelMetrics!.overflowWrap).toBe('normal')
      expect(heroLabelMetrics!.wordBreak).toBe('normal')
      expect(heroLabelMetrics!.textAlign).toBe('center')

      await page.locator('#about').scrollIntoViewIfNeeded()
      await page.waitForTimeout(350)

      const aboutMetrics = await page.evaluate(() => {
        const el = document.querySelector('#about .about-body-text')
        if (!el) return null
        const cs = getComputedStyle(el)
        const lineHeightPx = parseFloat(cs.lineHeight)
        const fontSizePx = parseFloat(cs.fontSize)

        const words = Array.from(el.querySelectorAll('[data-reveal-word="true"]'))
        const wordSplitFailures: Array<{ word: string; lineCount: number; height: number }> = []
        for (const w of words) {
          const rects = Array.from(w.getClientRects())
          const r = w.getBoundingClientRect()
          if (rects.length !== 1 || r.height > lineHeightPx * 1.15) {
            wordSplitFailures.push({
              word: w.textContent ?? '',
              lineCount: rects.length,
              height: r.height,
            })
          }
        }

        const emphWeights = Array.from(el.querySelectorAll('.reveal-word-emphasis')).map((e) =>
          Number(getComputedStyle(e).fontWeight)
        )
        const baseWeight = Number(cs.fontWeight)
        const srText = el.querySelector('.sr-only')?.textContent?.trim() ?? ''
        const aboutSec = document.getElementById('about')
        const nextSec = aboutSec?.nextElementSibling
        const aboutRect = aboutSec?.getBoundingClientRect()
        const paraRect = el.getBoundingClientRect()
        const nextRect = nextSec?.getBoundingClientRect()

        return {
          fontSizePx,
          lineHeightRatio: lineHeightPx / fontSizePx,
          overflowWrap: cs.overflowWrap,
          wordBreak: cs.wordBreak,
          hyphens: cs.hyphens,
          textWrap: cs.textWrap,
          textAlign: cs.textAlign,
          wordCount: words.length,
          wordSplitFailures,
          emphWeights,
          baseWeight,
          srTextLength: srText.length,
          hasOverflow: document.documentElement.scrollWidth > document.documentElement.clientWidth,
          aboutHasControls: aboutSec ? aboutSec.querySelectorAll('a, button').length : -1,
          bottomPadPx: aboutRect ? aboutRect.bottom - paraRect.bottom : -1,
          nextGapPx: aboutRect && nextRect ? Math.abs(nextRect.top - aboutRect.bottom) : 0,
        }
      })

      expect(aboutMetrics).not.toBeNull()
      expect(aboutMetrics!.aboutHasControls).toBe(0)
      expect(aboutMetrics!.bottomPadPx).toBeGreaterThanOrEqual(80)
      expect(aboutMetrics!.bottomPadPx).toBeLessThanOrEqual(165)
      expect(aboutMetrics!.nextGapPx).toBeLessThanOrEqual(1)
      expect(aboutMetrics!.wordCount).toBeGreaterThan(10)
      expect(aboutMetrics!.wordSplitFailures).toEqual([])
      expect(aboutMetrics!.overflowWrap).toBe('normal')
      expect(aboutMetrics!.wordBreak).toBe('normal')
      expect(aboutMetrics!.textWrap).toBe('pretty')
      expect(aboutMetrics!.textAlign).toBe('center')
      expect(aboutMetrics!.lineHeightRatio).toBeGreaterThanOrEqual(1.55)
      expect(aboutMetrics!.lineHeightRatio).toBeLessThanOrEqual(1.65)
      expect(aboutMetrics!.srTextLength).toBeGreaterThan(0)
      expect(aboutMetrics!.hasOverflow).toBe(false)
      if (aboutMetrics!.emphWeights.length > 0) {
        expect(Math.min(...aboutMetrics!.emphWeights)).toBeGreaterThan(aboutMetrics!.baseWeight)
      }
      if (vp.width === 360) {
        expect(aboutMetrics!.fontSizePx).toBeCloseTo(18, 0)
        expect(heroLabelMetrics!.fontSizePx).toBeCloseTo(12, 0)
      } else if (vp.width === 1440) {
        expect(aboutMetrics!.fontSizePx).toBeCloseTo(28, 0)
      }
    }

    // Scroll About paragraph past reveal end ('end 0.3') and verify last word reaches full brightness
    // before #about leaves the viewport, and navbar Start a Project reaches #contact
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto('/')
    await page.evaluate(() => document.fonts.ready)
    await page.evaluate(() => {
      const p = document.querySelector('#about .about-body-text')
      if (!p) return
      const rect = p.getBoundingClientRect()
      const targetY = window.scrollY + rect.bottom - window.innerHeight * 0.25
      window.scrollTo({ top: targetY, behavior: 'instant' })
    })
    await page.waitForTimeout(250)
    const endRevealState = await page.evaluate(() => {
      const about = document.getElementById('about')
      const words = Array.from(
        document.querySelectorAll<HTMLElement>('#about [data-reveal-word="true"]')
      )
      const lastWord = words[words.length - 1]
      return {
        lastWordOpacity: lastWord ? Number(getComputedStyle(lastWord).opacity) : 0,
        aboutBottomInViewport: about ? about.getBoundingClientRect().bottom : 0,
      }
    })
    expect(endRevealState.lastWordOpacity).toBeGreaterThanOrEqual(0.98)
    expect(endRevealState.aboutBottomInViewport).toBeGreaterThan(0)

    // Verify overlay navigation Contact link still reaches #contact cleanly
    await page.getByRole('button', { name: /open navigation menu/i }).click()
    await page.locator('nav[aria-label="Overlay navigation"] a[href="#contact"]').click()
    await expect
      .poll(
        async () =>
          page.evaluate(() =>
            Math.abs(document.getElementById('contact')!.getBoundingClientRect().top)
          ),
        {
          timeout: 4000,
        }
      )
      .toBeLessThan(200)

    // Reduced-motion: About text renders at full opacity immediately
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto('/')
    await page.waitForSelector('#site-nav-dialog', { state: 'attached' })
    await page.evaluate(() => document.fonts.ready)
    await page.waitForTimeout(100)
    await expect(page.locator('#about .about-body-text')).toBeAttached()
    await page.locator('#about .about-body-text').scrollIntoViewIfNeeded()
    const reducedOpacity = await page
      .locator('#about .about-body-text')
      .evaluate((el) => Number(getComputedStyle(el).opacity))
    expect(reducedOpacity).toBe(1)
    await page.emulateMedia({ reducedMotion: 'no-preference' })

    expect(errors).toEqual([])
  })
})

test.describe.serial('CMS-driven Collage & Timeline (#products & #process)', () => {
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
      // 3. Verify 1440px DOM placement right before Services + pinned sticky reveal at 0%, 50%, 100%, unpin, and reverse
      await page.setViewportSize({ width: 1440, height: 900 })
      await page.goto('/')

      const processSection = page.locator('#process')
      await expect(processSection).toBeAttached()
      await expect(
        page.getByRole('heading', { level: 2, name: /how the work gets done/i })
      ).toBeVisible()
      await expect(processSection.locator('ol.process-steps-list li')).toHaveCount(totalPublished)

      const isDirectlyBeforeServices = await page.evaluate(() => {
        const about = document.getElementById('about')
        const process = document.getElementById('process')
        const services = document.getElementById('services')
        return Boolean(
          about &&
          process &&
          services &&
          about.nextElementSibling === process &&
          process.nextElementSibling === services
        )
      })
      expect(isDirectlyBeforeServices).toBe(true)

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

      const readColorAlpha = (el: Element) => {
        const c = getComputedStyle(el).color
        const m = c.match(/rgba?\([^,]+,[^,]+,[^,]+(?:,\s*([0-9.]+))?\)/i)
        if (!m) return 1
        return m[1] !== undefined ? Number(m[1]) : 1
      }

      // 0% of track: pinned at top = 0, words start dim, cards are empty outlines, no heading icon gap
      await page.evaluate((y) => window.scrollTo({ top: y, behavior: 'instant' }), trackBox.y)
      await page.waitForTimeout(450)
      const stickyTopAtZero = await stickyFrame.evaluate((el) => el.getBoundingClientRect().top)
      expect(Math.abs(stickyTopAtZero)).toBeLessThanOrEqual(2)
      await expect(processSection.locator('.process-title .scroll-reveal-icon-slot')).toHaveCount(0)
      await expect.poll(async () => await lastTitleWord.evaluate(readColorAlpha)).toBeLessThan(0.4)
      await expect
        .poll(async () =>
          Number(await lastCardSurface.evaluate((el) => getComputedStyle(el).opacity))
        )
        .toBeLessThan(0.15)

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

      // 100% of track: all words pure white and cards filled
      await page.evaluate(
        (y) => window.scrollTo({ top: y, behavior: 'instant' }),
        trackBox.y + scrollableSpan
      )
      await page.waitForTimeout(800)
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

      // 4. Verify 360px mobile (non-pinned vertical rail layout directly before Services, step reveal around screen middle)
      await page.setViewportSize({ width: 360, height: 800 })
      await page.goto('/')
      const mobileProcess = page.locator('#process')
      await expect(mobileProcess).toHaveAttribute('data-process-scroll', 'mobile-flow')
      const mobileStickyPos = await mobileProcess
        .locator('.process-sticky')
        .evaluate((el) => getComputedStyle(el).position)
      expect(mobileStickyPos).not.toBe('sticky')

      const isMobileBeforeServices = await page.evaluate(() => {
        const about = document.getElementById('about')
        const process = document.getElementById('process')
        const services = document.getElementById('services')
        return Boolean(
          about &&
          process &&
          services &&
          about.nextElementSibling === process &&
          process.nextElementSibling === services
        )
      })
      expect(isMobileBeforeServices).toBe(true)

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

  test('hides #products when unflagged and renders #process -> Services -> #products order with Wall-to-Flank pin/unpin', async ({
    page,
    request,
  }) => {
    test.setTimeout(60_000)
    const health = await request.get('/api/health')
    test.skip(!health.ok(), 'Skipped when database is not configured (e.g. secretless CI)')

    const adminEmail = process.env.ADMIN_EMAIL
    const adminPassword = process.env.ADMIN_PASSWORD
    test.skip(!adminEmail || !adminPassword, 'Skipped without ADMIN_EMAIL/ADMIN_PASSWORD')

    const errors: string[] = []
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text())
    })

    // 1. Default unflagged state -> #products hidden with no gap
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto('/')
    await expect(page.locator('#products')).toHaveCount(0)

    const insertedMedia = await db
      .insert(media)
      .values({
        publicId: `stim-test/e2e-collage-${Date.now()}`,
        url: '/brand/generated/icon-512.png',
        secureUrl: '/brand/generated/icon-512.png',
        resourceType: 'image',
        format: 'png',
        bytes: 12000,
        width: 512,
        height: 512,
        altText: 'E2E product showcase frame',
        folder: 'stim-test',
      })
      .returning({ id: media.id })
    const tempMediaId = insertedMedia[0]!.id

    try {
      // 2. Log into admin, create a published project with 4 flagged collage images, and publish 1 timeline step
      await page.goto('/login')
      await page.getByLabel('Email').fill(adminEmail!)
      await page.getByLabel('Password').fill(adminPassword!)
      await page.getByRole('button', { name: /sign in/i }).click()
      await expect(page).toHaveURL(/\/admin/)

      await page.goto('/admin/projects')
      expect(await page.evaluate(() => document.documentElement.classList.contains('lenis'))).toBe(
        false
      )
      await page.getByRole('button', { name: /\+ New Project/i }).click()
      await page.locator('#proj-title').fill('E2E Collage Showcase')
      await page.locator('#proj-cat').fill('Product Platform')
      await page
        .locator('#proj-summary')
        .fill('Temporary published project for #products collage E2E verification.')
      await page.locator('#proj-status').selectOption('published')

      // Attach 4 library image rows and flag each for Products collage
      for (let i = 0; i < 3; i++) {
        await page.getByRole('button', { name: /\+ Add Attachment/i }).click()
      }
      for (let i = 0; i < 4; i++) {
        await page.getByLabel(`Attachment ${i + 1} library media`).selectOption(tempMediaId)
      }
      const collageCheckboxes = page.getByLabel('Show in Products collage')
      for (let i = 0; i < 4; i++) {
        await collageCheckboxes.nth(i).check()
      }

      await page.getByRole('button', { name: /^Save Project$/ }).click()
      await expect(page.getByText('Project saved.')).toBeVisible()

      await page.goto('/admin/process')
      const firstPub = page.getByRole('button', { name: /^Publish$/ }).first()
      if ((await firstPub.count()) > 0) {
        await firstPub.click()
        await expect(page.getByRole('button', { name: /^Unpublish$/ })).toHaveCount(1)
      }

      // 3. 1440px verification: DOM order, 0%/50%/100% Wall->Flank transition, pin/unpin, reverse
      await page.setViewportSize({ width: 1440, height: 900 })
      await page.goto('/')

      const productsSection = page.locator('#products')
      await expect(productsSection).toBeAttached()
      await expect(
        page.getByRole('heading', { level: 2, name: /products we offer/i })
      ).toBeVisible()
      await expect(productsSection.getByRole('link', { name: /start a project/i })).toHaveCount(0)
      await expect(productsSection.locator('.products-cta-wrap')).toHaveCount(0)

      const orderOkDesktop = await page.evaluate(() => {
        const process = document.getElementById('process')
        const services = document.getElementById('services')
        const products = document.getElementById('products')
        return Boolean(
          process &&
          services &&
          products &&
          process.nextElementSibling === services &&
          services.nextElementSibling === products
        )
      })
      expect(orderOkDesktop).toBe(true)

      const box = await productsSection.boundingBox()
      expect(box).not.toBeNull()
      if (!box) return

      const stage = productsSection.locator('.products-sticky-stage')
      const centerCol = productsSection.locator('.products-col-center').first()
      const span = Math.max(200, box.height - 900)

      // 0% (Wall state): pinned at top = 0 and center wall opaque
      await page.evaluate((y) => window.scrollTo({ top: y, behavior: 'instant' }), box.y)
      await page.waitForTimeout(500)
      const stageTop0 = await stage.evaluate((el) => el.getBoundingClientRect().top)
      expect(Math.abs(stageTop0)).toBeLessThanOrEqual(2)
      await expect
        .poll(async () => Number(await centerCol.evaluate((el) => getComputedStyle(el).opacity)))
        .toBeGreaterThan(0.9)

      // 50% (Transition): still pinned and center columns clearing
      await page.evaluate(
        (y) => window.scrollTo({ top: y, behavior: 'instant' }),
        box.y + span * 0.5
      )
      await page.waitForTimeout(700)
      const stageTop50 = await stage.evaluate((el) => el.getBoundingClientRect().top)
      expect(Math.abs(stageTop50)).toBeLessThanOrEqual(2)
      await expect
        .poll(async () => Number(await centerCol.evaluate((el) => getComputedStyle(el).opacity)))
        .toBeLessThan(0.6)

      // 100% (Flank state): center cleared (opacity ≈ 0), linked photo cards interactive
      await page.evaluate((y) => window.scrollTo({ top: y, behavior: 'instant' }), box.y + span)
      await page.waitForTimeout(800)
      await expect
        .poll(async () => Number(await centerCol.evaluate((el) => getComputedStyle(el).opacity)))
        .toBeLessThan(0.05)

      const linkedCard = productsSection.locator('a[href="/projects/e2e-collage-showcase"]').first()
      await expect(linkedCard).toBeVisible()

      // Past track: unpins cleanly upward
      await page.evaluate(
        (y) => window.scrollTo({ top: y, behavior: 'instant' }),
        box.y + span + 350
      )
      await page.waitForTimeout(200)
      const stageTopAfter = await stage.evaluate((el) => el.getBoundingClientRect().top)
      expect(stageTopAfter).toBeLessThan(-100)

      // Reverse scroll back to 0%: Wall restores cleanly
      await page.evaluate((y) => window.scrollTo({ top: y, behavior: 'instant' }), box.y)
      await page.waitForTimeout(800)
      await expect
        .poll(async () => Number(await centerCol.evaluate((el) => getComputedStyle(el).opacity)))
        .toBeGreaterThan(0.85)

      const desktopOverflow = await page.evaluate(
        () => document.documentElement.scrollWidth > document.documentElement.clientWidth
      )
      expect(desktopOverflow).toBe(false)

      // 4. 360px mobile verification: DOM order, non-pinned, <= 8 mobile images, zero overflow
      await page.setViewportSize({ width: 360, height: 800 })
      await page.goto('/')
      const mobileProducts = page.locator('#products')
      await expect(mobileProducts).toHaveAttribute('data-products-state', 'mobile')
      const mStagePos = await mobileProducts
        .locator('.products-sticky-stage')
        .evaluate((el) => getComputedStyle(el).position)
      expect(mStagePos).not.toBe('sticky')

      const orderOkMobile = await page.evaluate(() => {
        const process = document.getElementById('process')
        const services = document.getElementById('services')
        const products = document.getElementById('products')
        return Boolean(
          process &&
          services &&
          products &&
          process.nextElementSibling === services &&
          services.nextElementSibling === products
        )
      })
      expect(orderOkMobile).toBe(true)

      const mobileImgCount = await mobileProducts.locator('.products-mobile-grid img').count()
      expect(mobileImgCount).toBeGreaterThan(0)
      expect(mobileImgCount).toBeLessThanOrEqual(8)

      const mobileOverflow = await page.evaluate(
        () => document.documentElement.scrollWidth > document.documentElement.clientWidth
      )
      expect(mobileOverflow).toBe(false)
    } finally {
      // Clean up temporary project, unpublish process step, and remove temp media row
      await page.setViewportSize({ width: 1440, height: 900 })
      await page.goto('/admin/projects')
      const cardRow = page.locator('.glass-dark', { hasText: 'E2E Collage Showcase' })
      if ((await cardRow.count()) > 0) {
        await cardRow.getByRole('button', { name: /^Delete$/ }).click()
        await page
          .getByRole('dialog', { name: /confirm project deletion/i })
          .getByRole('button', { name: /^Confirm Delete$/ })
          .click()
        await expect(cardRow).toHaveCount(0)
      }

      await page.goto('/admin/process')
      while ((await page.getByRole('button', { name: /^Unpublish$/ }).count()) > 0) {
        const before = await page.getByRole('button', { name: /^Unpublish$/ }).count()
        await page
          .getByRole('button', { name: /^Unpublish$/ })
          .first()
          .click()
        await expect(page.getByRole('button', { name: /^Unpublish$/ })).toHaveCount(before - 1)
      }

      await db.delete(media).where(eq(media.id, tempMediaId))
    }

    expect(errors).toEqual([])
  })
})

test.describe('Section order (Process -> Services -> Products) & shared SectionHeading parity', () => {
  test('renders Process -> Services -> Products with identical heading tokens, aligned left edges, nav link scroll, sticky pinning, end-state contrast, and zero 360px overflow', async ({
    page,
    request,
  }) => {
    test.setTimeout(90_000)
    const health = await request.get('/api/health')
    test.skip(!health.ok(), 'Skipped when database is not configured (e.g. secretless CI)')

    const errors: string[] = []
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text())
    })

    // Ensure at least 1 published step and 1 collage item exist if running against a clean DB
    const publishedSteps = await db
      .select({ id: processSteps.id })
      .from(processSteps)
      .where(eq(processSteps.status, 'published'))
    const createdStepIds: string[] = []
    let createdMediaId: string | null = null
    let createdProjId: string | null = null

    if (publishedSteps.length === 0) {
      const [sRow] = await db
        .insert(processSteps)
        .values({
          title: 'Temp Discovery',
          phaseLabel: 'Phase 01',
          weekStart: 1,
          weekEnd: 3,
          icon: 'compass',
          status: 'published',
          sortOrder: 99,
        })
        .returning({ id: processSteps.id })
      createdStepIds.push(sRow!.id)
    }

    const flaggedCollage = await db
      .select({ id: projectMedia.id })
      .from(projectMedia)
      .innerJoin(projects, eq(projectMedia.projectId, projects.id))
      .where(and(eq(projects.status, 'published'), eq(projectMedia.showInProductsCollage, true)))
    const hasCollage = flaggedCollage.length > 0

    if (!hasCollage) {
      const ts = Date.now()
      const [mRow] = await db
        .insert(media)
        .values({
          publicId: `stim-test/order-check-${ts}`,
          url: '/brand/generated/icon-512.png',
          secureUrl: '/brand/generated/icon-512.png',
          resourceType: 'image',
          format: 'png',
          bytes: 12000,
          width: 512,
          height: 512,
          altText: 'Temp showcase card',
          folder: 'stim-test',
        })
        .returning({ id: media.id })
      createdMediaId = mRow!.id
      const [pRow] = await db
        .insert(projects)
        .values({
          slug: `temp-order-proj-${ts}`,
          numberLabel: '99',
          category: 'Web Platform',
          title: 'Temp Order Showcase',
          summary: 'Temp summary',
          status: 'published',
          sortOrder: 99,
        })
        .returning({ id: projects.id })
      createdProjId = pRow!.id
      await db.insert(projectMedia).values({
        projectId: createdProjId,
        mediaId: createdMediaId,
        slot: 'c2',
        altText: 'Temp card',
        sortOrder: 0,
        showInProductsCollage: true,
        productsSortOrder: 0,
      })
    }

    try {
      for (const vp of [
        { width: 1440, height: 900 },
        { width: 768, height: 1024 },
        { width: 360, height: 800 },
      ]) {
        await page.setViewportSize(vp)
        await page.goto('/')
        await page.evaluate(() => document.fonts.ready)
        await page.waitForTimeout(300)

        const audit = await page.evaluate(() => {
          const ids = Array.from(document.querySelectorAll('main > section[id]')).map((s) => s.id)
          const p = document.getElementById('process')
          const s = document.getElementById('services')
          const pr = document.getElementById('products')
          const pj = document.getElementById('projects')

          const readHeading = (sec: Element | null) => {
            const h2 = sec?.querySelector('h2')
            const eb = sec?.querySelector('.section-heading-eyebrow')
            if (!h2 || !eb) return null
            const hCs = getComputedStyle(h2)
            const ebCs = getComputedStyle(eb)
            const hR = h2.getBoundingClientRect()
            const ebR = eb.getBoundingClientRect()
            return {
              fontFamily: hCs.fontFamily,
              fontWeight: hCs.fontWeight,
              fontSize: hCs.fontSize,
              lineHeight: hCs.lineHeight,
              letterSpacing: hCs.letterSpacing,
              textTransform: hCs.textTransform,
              left: Math.round(hR.left * 10) / 10,
              eyebrowLeft: Math.round(ebR.left * 10) / 10,
              eyebrowGap: Math.round((hR.top - ebR.bottom) * 10) / 10,
              eyebrowFontSize: ebCs.fontSize,
              eyebrowWeight: ebCs.fontWeight,
              eyebrowTracking: ebCs.letterSpacing,
            }
          }

          const board = p?.querySelector('.process-board')
          const boardLeft = board ? Math.round(board.getBoundingClientRect().left * 10) / 10 : null

          return {
            ids,
            consecutiveOrder: Boolean(
              p && s && pr && p.nextElementSibling === s && s.nextElementSibling === pr
            ),
            process: readHeading(p),
            services: readHeading(s),
            products: pr ? readHeading(pr) : null,
            projects: pj ? readHeading(pj) : null,
            boardLeft,
            overflow: document.documentElement.scrollWidth > document.documentElement.clientWidth,
          }
        })

        expect(audit.overflow).toBe(false)
        expect(audit.consecutiveOrder).toBe(true)
        expect(audit.process).not.toBeNull()
        expect(audit.services).not.toBeNull()

        // Process, Services, and Products (and Projects) headings share identical computed typography
        for (const key of [
          'fontFamily',
          'fontWeight',
          'fontSize',
          'lineHeight',
          'letterSpacing',
          'textTransform',
          'eyebrowFontSize',
          'eyebrowWeight',
          'eyebrowTracking',
        ] as const) {
          expect(audit.process![key]).toBe(audit.services![key])
          if (audit.products) {
            expect(audit.products[key]).toBe(audit.services![key])
          }
          if (audit.projects) {
            expect(audit.projects[key]).toBe(audit.services![key])
          }
        }

        // Process eyebrow, heading, and timeline board align identically to Services left edge
        expect(Math.abs(audit.process!.left - audit.services!.left)).toBeLessThanOrEqual(2)
        expect(
          Math.abs(audit.process!.eyebrowLeft - audit.services!.eyebrowLeft)
        ).toBeLessThanOrEqual(2)
        expect(Math.abs(audit.boardLeft! - audit.services!.left)).toBeLessThanOrEqual(2)
        expect(
          Math.abs(audit.process!.eyebrowGap - audit.services!.eyebrowGap)
        ).toBeLessThanOrEqual(2)
      }

      // Desktop 1440px: Process word spacing, navbar link order + scroll, contrast, and sticky pins
      await page.setViewportSize({ width: 1440, height: 900 })
      await page.goto('/')
      await page.evaluate(() => document.fonts.ready)
      await page.waitForTimeout(300)

      // No large word gap in #process heading
      const headingGaps = await page.evaluate(() => {
        const h2 = document.querySelector('#process h2')
        if (!h2) return { badGaps: [] as number[], iconSlots: 99, maxClientRects: 99 }
        const fontSize = parseFloat(getComputedStyle(h2).fontSize)
        const words = Array.from(h2.querySelectorAll('.scroll-reveal-word')).map((el) => {
          const r = el.getBoundingClientRect()
          return {
            text: el.textContent?.trim() ?? '',
            left: r.left,
            right: r.right,
            top: r.top,
            clientRectCount: el.getClientRects().length,
          }
        })
        const badGaps: number[] = []
        for (let i = 1; i < words.length; i++) {
          const prev = words[i - 1]!
          const curr = words[i]!
          if (Math.abs(curr.top - prev.top) < 10) {
            const gap = curr.left - prev.right
            if (gap > fontSize * 0.45 || gap < 0) {
              badGaps.push(Math.round(gap * 10) / 10)
            }
          }
        }
        return {
          badGaps,
          iconSlots: h2.querySelectorAll('.scroll-reveal-icon-slot').length,
          maxClientRects: Math.max(...words.map((w) => w.clientRectCount)),
        }
      })
      expect(headingGaps.iconSlots).toBe(0)
      expect(headingGaps.badGaps).toEqual([])
      expect(headingGaps.maxClientRects).toBe(1)

      // Menu overlay link order matches DOM order and links scroll cleanly
      await page.getByRole('button', { name: /open navigation menu/i }).click()
      const navHrefs = await page
        .locator('nav[aria-label="Overlay navigation"] a')
        .evaluateAll((els) => els.map((a) => a.getAttribute('href')))
      const pIdx = navHrefs.indexOf('#process')
      const sIdx = navHrefs.indexOf('#services')
      expect(pIdx).toBeGreaterThan(-1)
      expect(sIdx).toBeGreaterThan(-1)
      expect(pIdx).toBeLessThan(sIdx)
      const prIdx = navHrefs.indexOf('#products')
      if (prIdx !== -1) {
        expect(sIdx).toBeLessThan(prIdx)
      }
      await page.keyboard.press('Escape')

      for (const href of ['#process', '#services', ...(prIdx !== -1 ? ['#products'] : [])]) {
        const yBefore = await page.evaluate(() => window.scrollY)
        await page.getByRole('button', { name: /open navigation menu/i }).click()
        await page.locator(`nav[aria-label="Overlay navigation"] a[href="${href}"]`).click()
        await expect
          .poll(async () => Math.abs((await page.evaluate(() => window.scrollY)) - yBefore))
          .toBeGreaterThan(100)
      }

      // Reload cleanly before instant-scroll sticky checks so nav Lenis tween does not interfere
      await page.goto('/')
      await page.evaluate(() => document.fonts.ready)
      await page.waitForTimeout(300)

      // Process end-state contrast check & sticky travel release across Process, Products, Projects
      const pMetrics = await page.evaluate(() => {
        const el = document.getElementById('process')
        if (!el) return null
        const r = el.getBoundingClientRect()
        return { top: r.top + window.scrollY, height: r.height }
      })
      expect(pMetrics).not.toBeNull()
      if (pMetrics) {
        const pSpan = Math.max(200, pMetrics.height - 900)
        await page.evaluate(
          (y) => window.scrollTo({ top: y, behavior: 'instant' }),
          pMetrics.top + pSpan * 0.5
        )
        await page.waitForTimeout(700)
        const pPinnedTop = await page
          .locator('#process .process-sticky')
          .evaluate((el) => el.getBoundingClientRect().top)
        expect(Math.abs(pPinnedTop)).toBeLessThanOrEqual(2)

        const contrast = await page.evaluate(() => {
          const parseRgb = (str: string) => {
            const m = str.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/)
            return m ? [Number(m[1]), Number(m[2]), Number(m[3])] : [0, 0, 0]
          }
          const relLum = ([r, g, b]: number[]) => {
            const c = [r, g, b].map((v) => {
              const s = (v ?? 0) / 255
              return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
            })
            return 0.2126 * c[0]! + 0.7152 * c[1]! + 0.0722 * c[2]!
          }
          const sec = document.getElementById('process')!
          const lastWord = sec.querySelector('.process-title .scroll-reveal-word:last-of-type')!
          const lBg = relLum(parseRgb(getComputedStyle(sec).backgroundColor))
          const lFg = relLum(parseRgb(getComputedStyle(lastWord).color))
          return (Math.max(lBg, lFg) + 0.05) / (Math.min(lBg, lFg) + 0.05)
        })
        expect(contrast).toBeGreaterThanOrEqual(4.5)

        await page.evaluate(
          (y) => window.scrollTo({ top: y, behavior: 'instant' }),
          pMetrics.top + pSpan + 350
        )
        await page.waitForTimeout(250)
        const pReleasedTop = await page
          .locator('#process .process-sticky')
          .evaluate((el) => el.getBoundingClientRect().top)
        expect(pReleasedTop).toBeLessThan(-100)
      }

      // Sticky pin & release for Products collage and Projects gallery
      for (const stickyTarget of [
        { outer: '#products', inner: '#products .products-sticky-stage' },
        {
          outer: '#projects .projects-track-container',
          inner: '#projects .projects-sticky-stage',
        },
      ]) {
        const sMetrics = await page.evaluate((sel) => {
          const el = document.querySelector(sel)
          if (!el) return null
          const r = el.getBoundingClientRect()
          return { top: r.top + window.scrollY, height: r.height }
        }, stickyTarget.outer)
        if (!sMetrics) continue
        const sSpan = Math.max(200, sMetrics.height - 900)
        await page.evaluate(
          (y) => window.scrollTo({ top: y, behavior: 'instant' }),
          sMetrics.top + sSpan * 0.5
        )
        await page.waitForTimeout(450)
        const midTop = await page
          .locator(stickyTarget.inner)
          .evaluate((el) => el.getBoundingClientRect().top)
        expect(Math.abs(midTop)).toBeLessThanOrEqual(2)

        await page.evaluate(
          (y) => window.scrollTo({ top: y, behavior: 'instant' }),
          sMetrics.top + sSpan + 350
        )
        await page.waitForTimeout(250)
        const afterTop = await page
          .locator(stickyTarget.inner)
          .evaluate((el) => el.getBoundingClientRect().top)
        expect(afterTop).toBeLessThan(-100)
      }
    } finally {
      if (createdStepIds.length > 0) {
        await db.delete(processSteps).where(inArray(processSteps.id, createdStepIds))
      }
      if (createdProjId) {
        await db.delete(projects).where(eq(projects.id, createdProjId))
      }
      if (createdMediaId) {
        await db.delete(media).where(eq(media.id, createdMediaId))
      }
    }

    expect(errors).toEqual([])
  })
})

test.describe('Transparent viewfinder navbar & overlay menu', () => {
  test('verifies fixed transparent bar, untouched logo, CornerBrackets, theme switching, passthrough clicks, focus trap, and reduced motion across 1440px, 768px, and 360px', async ({
    page,
    request,
  }) => {
    const health = await request.get('/api/health')
    test.skip(!health.ok(), 'Skipped when database is not configured (e.g. secretless CI)')

    const consoleErrors: string[] = []
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text())
    })

    // 1. Desktop 1440px checks
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto('/')
    await page.evaluate(() => document.fonts.ready)
    await page.waitForTimeout(850) // allow bracket intro animation to settle cleanly

    const inspectHeaderThemeColors = async (sectionBgCss: string) =>
      page.evaluate((bgCss) => {
        const parseRgba = (str: string): [number, number, number, number] => {
          const m = str.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([0-9.]+))?\)/i)
          if (m)
            return [Number(m[1]), Number(m[2]), Number(m[3]), m[4] !== undefined ? Number(m[4]) : 1]
          const hex = str.trim().replace('#', '')
          return [
            parseInt(hex.slice(0, 2), 16),
            parseInt(hex.slice(2, 4), 16),
            parseInt(hex.slice(4, 6), 16),
            1,
          ]
        }
        const blendOver = (
          fg: [number, number, number, number],
          bg: [number, number, number, number]
        ): [number, number, number] => {
          const a = fg[3]
          return [
            Math.round(fg[0] * a + bg[0] * (1 - a)),
            Math.round(fg[1] * a + bg[1] * (1 - a)),
            Math.round(fg[2] * a + bg[2] * (1 - a)),
          ]
        }
        const srgb = (c: number) => {
          const s = c / 255
          return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4)
        }
        const lum = (rgb: [number, number, number]) =>
          0.2126 * srgb(rgb[0]) + 0.7152 * srgb(rgb[1]) + 0.0722 * srgb(rgb[2])
        const contrast = (a: [number, number, number], b: [number, number, number]) => {
          const l1 = lum(a)
          const l2 = lum(b)
          return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05)
        }
        const rootStyles = getComputedStyle(document.documentElement)
        const brandNavyRgb = parseRgba(rootStyles.getPropertyValue('--brand-navy'))
        const brandBlueRgb = parseRgba(rootStyles.getPropertyValue('--brand-blue'))
        const sectionBg = parseRgba(bgCss)

        const header = document.getElementById('site-header')!
        const start = header.querySelector<HTMLAnchorElement>('a.nav-start-btn')!
        const menu = header.querySelector<HTMLButtonElement>('button.nav-menu-btn')!
        const tagline = header.querySelector<HTMLElement>('.nav-tagline')!
        const wmLight = header.querySelector<HTMLImageElement>('img.nav-wordmark--light')!
        const wmNavy = header.querySelector<HTMLImageElement>('img.nav-wordmark--navy')!

        const startCs = getComputedStyle(start)
        const menuCs = getComputedStyle(menu)
        const tagCs = getComputedStyle(tagline)

        const startBg = parseRgba(startCs.backgroundColor)
        const startFg = parseRgba(startCs.color)
        const menuFg = parseRgba(menuCs.color)
        const tagFg = parseRgba(tagCs.color)

        return {
          theme: header.getAttribute('data-theme'),
          brandNavyCss: `rgb(${brandNavyRgb[0]}, ${brandNavyRgb[1]}, ${brandNavyRgb[2]})`,
          brandBlueCss: `rgb(${brandBlueRgb[0]}, ${brandBlueRgb[1]}, ${brandBlueRgb[2]})`,
          startBg: startCs.backgroundColor,
          startFg: startCs.color,
          startContrast: contrast(blendOver(startFg, startBg), [
            startBg[0],
            startBg[1],
            startBg[2],
          ]),
          menuBg: menuCs.backgroundColor,
          menuFg: menuCs.color,
          menuBorderColor: menuCs.borderTopColor,
          menuBorderWidth: menuCs.borderTopWidth,
          menuContrast: contrast(blendOver(menuFg, sectionBg), [
            sectionBg[0],
            sectionBg[1],
            sectionBg[2],
          ]),
          tagVisible: tagCs.display !== 'none',
          tagFg: tagCs.color,
          tagContrast: contrast(blendOver(tagFg, sectionBg), [
            sectionBg[0],
            sectionBg[1],
            sectionBg[2],
          ]),
          wmLightDisplay: getComputedStyle(wmLight).display,
          wmNavyDisplay: getComputedStyle(wmNavy).display,
          wmLightSrc: wmLight.getAttribute('src'),
          wmNavySrc: wmNavy.getAttribute('src'),
        }
      }, sectionBgCss)

    const desktopState = await page.evaluate(() => {
      const header = document.getElementById('site-header')
      if (!header) return null
      const hs = getComputedStyle(header)
      const logoLink = header.querySelector<HTMLAnchorElement>('a.brand-pill-nav')
      const imgs = logoLink ? Array.from(logoLink.querySelectorAll('img')) : []
      const tagline = header.querySelector<HTMLElement>('.nav-tagline')
      const startLink = header.querySelector<HTMLAnchorElement>('a.nav-start-btn')
      const menuBtn = header.querySelector<HTMLButtonElement>('button.nav-menu-btn')
      const bracketCount = header.querySelectorAll('.nav-bracket-corner').length
      const centerHit = document.elementFromPoint(Math.round(window.innerWidth / 2), 40)

      return {
        position: hs.position,
        backgroundColor: hs.backgroundColor,
        borderBottomWidth: hs.borderBottomWidth,
        boxShadow: hs.boxShadow,
        backdropFilter: hs.backdropFilter,
        theme: header.getAttribute('data-theme'),
        hasInlineNav: Boolean(header.querySelector('nav')),
        logoHref: logoLink?.getAttribute('href'),
        iconSrc: imgs[0]?.getAttribute('src'),
        iconW: imgs[0]?.getBoundingClientRect().width,
        iconH: imgs[0]?.getBoundingClientRect().height,
        wordmarkSrc: imgs[1]?.getAttribute('src'),
        wordmarkH: imgs[1]?.getBoundingClientRect().height,
        taglineVisible: tagline ? getComputedStyle(tagline).display !== 'none' : false,
        taglineText: tagline?.textContent?.trim(),
        taglineAriaHidden: tagline?.getAttribute('aria-hidden'),
        startHref: startLink?.getAttribute('href'),
        startAccessibleName: startLink?.getAttribute('aria-label'),
        menuLabel: menuBtn?.textContent?.trim(),
        bracketCount,
        centerHitInsideHeader: header.contains(centerHit),
      }
    })

    expect(desktopState).not.toBeNull()
    expect(desktopState?.position).toBe('fixed')
    expect(desktopState?.backgroundColor).toBe('rgba(0, 0, 0, 0)')
    expect(desktopState?.borderBottomWidth).toBe('0px')
    expect(desktopState?.boxShadow).toBe('none')
    expect(desktopState?.theme).toBe('dark')
    expect(desktopState?.hasInlineNav).toBe(false)
    expect(desktopState?.logoHref).toBe('/')
    expect(desktopState?.iconSrc).toContain('/brand/generated/icon-64.png')
    expect(Math.round(desktopState?.iconW ?? 0)).toBe(26)
    expect(Math.round(desktopState?.iconH ?? 0)).toBe(26)
    expect(desktopState?.wordmarkSrc).toContain('/brand/generated/wordmark-light.png')
    expect(Math.round(desktopState?.wordmarkH ?? 0)).toBe(14)
    expect(desktopState?.taglineVisible).toBe(true)
    expect(desktopState?.taglineText).toBe('[ BUILD. SCALE. GROW. ]')
    expect(desktopState?.taglineAriaHidden).toBe('true')
    expect(desktopState?.startHref).toBe('#contact')
    expect(desktopState?.startAccessibleName).toBe('Start a Project')
    expect(desktopState?.menuLabel).toBe('MENU')
    expect(desktopState?.bracketCount).toBe(8)
    expect(desktopState?.centerHitInsideHeader).toBe(false)

    // 1b. Assert dark theme brand tokens, wordmark visibility, and >= 4.5:1 contrast at 1440px
    const darkColors1440 = await inspectHeaderThemeColors('#000000')
    expect(darkColors1440.startBg).toBe(darkColors1440.brandBlueCss)
    expect(darkColors1440.startFg).toBe('rgb(255, 255, 255)')
    expect(darkColors1440.startContrast).toBeGreaterThanOrEqual(4.5)
    expect(darkColors1440.menuBg).toBe('rgba(0, 0, 0, 0)')
    expect(parseFloat(darkColors1440.menuBorderWidth)).toBeGreaterThanOrEqual(1)
    expect(darkColors1440.menuBorderColor).toBe('rgb(255, 255, 255)')
    expect(darkColors1440.menuFg).toBe('rgb(255, 255, 255)')
    expect(darkColors1440.menuContrast).toBeGreaterThanOrEqual(4.5)
    expect(darkColors1440.tagVisible).toBe(true)
    expect(darkColors1440.tagContrast).toBeGreaterThanOrEqual(4.5)
    expect(darkColors1440.wmLightDisplay).toBe('block')
    expect(darkColors1440.wmNavyDisplay).toBe('none')

    // 2. Scroll to light section (#services) -> theme flips to light (--brand-navy, navy wordmark visible)
    await page.locator('#services').scrollIntoViewIfNeeded()
    await page.evaluate(() => {
      const s = document.getElementById('services')
      if (s)
        window.scrollTo({
          top: s.getBoundingClientRect().top + window.scrollY + 80,
          behavior: 'instant',
        })
    })
    await expect
      .poll(async () => page.locator('#site-header').getAttribute('data-theme'))
      .toBe('light')
    await page.waitForTimeout(300)
    const lightColors1440 = await inspectHeaderThemeColors('#f5f5f7')
    expect(lightColors1440.startBg).toBe(lightColors1440.brandNavyCss)
    expect(lightColors1440.startFg).toBe('rgb(255, 255, 255)')
    expect(lightColors1440.startContrast).toBeGreaterThanOrEqual(4.5)
    expect(lightColors1440.menuBg).toBe('rgba(0, 0, 0, 0)')
    expect(parseFloat(lightColors1440.menuBorderWidth)).toBeGreaterThanOrEqual(1)
    expect(lightColors1440.menuBorderColor).toBe(lightColors1440.brandNavyCss)
    expect(lightColors1440.menuFg).toBe(lightColors1440.brandNavyCss)
    expect(lightColors1440.menuContrast).toBeGreaterThanOrEqual(4.5)
    expect(lightColors1440.tagFg).toBe(lightColors1440.brandNavyCss)
    expect(lightColors1440.tagContrast).toBeGreaterThanOrEqual(4.5)
    expect(lightColors1440.wmLightDisplay).toBe('none')
    expect(lightColors1440.wmNavyDisplay).toBe('block')
    expect(lightColors1440.wmNavySrc).toContain('/brand/generated/wordmark.png')

    // Scroll back to top (dark hero) -> returns to dark
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }))
    await expect
      .poll(async () => page.locator('#site-header').getAttribute('data-theme'))
      .toBe('dark')

    // 3. Menu overlay open, focus trap, scroll lock, inert background, Escape focus return
    const openBtn = page.getByRole('button', { name: /open navigation menu/i })
    await openBtn.click()
    const dialog = page.getByRole('dialog', { name: 'Site navigation' })
    const overlayEl = page.locator('#site-nav-dialog')
    await expect(dialog).toHaveAttribute('data-open', 'true')
    await expect(dialog).toHaveAttribute('aria-modal', 'true')

    const lockState = await page.evaluate(() => ({
      overflow: document.documentElement.style.overflow,
      mainInert: document.getElementById('main-content')?.inert ?? false,
      footerInert: document.querySelector('footer')?.inert ?? false,
      activeInDialog:
        document.getElementById('site-nav-dialog')?.contains(document.activeElement) ?? false,
    }))
    expect(lockState.overflow).toBe('hidden')
    expect(lockState.mainInert).toBe(true)
    expect(lockState.footerInert).toBe(true)
    expect(lockState.activeInDialog).toBe(true)

    // Tab forward through every focusable item inside dialog and verify wrap stays inside dialog
    for (let i = 0; i < 16; i++) {
      await page.keyboard.press('Tab')
      const inside = await page.evaluate(
        () => document.getElementById('site-nav-dialog')?.contains(document.activeElement) ?? false
      )
      expect(inside).toBe(true)
    }

    await page.keyboard.press('Escape')
    await expect(overlayEl).toHaveAttribute('data-open', 'false')
    await expect(openBtn).toBeFocused()

    // Clicking a section link closes menu and scrolls cleanly
    await openBtn.click()
    await page.locator('nav[aria-label="Overlay navigation"] a[href="#contact"]').click()
    await expect(overlayEl).toHaveAttribute('data-open', 'false')
    await expect.poll(async () => page.evaluate(() => window.scrollY)).toBeGreaterThan(500)

    // 4. Tablet 768px: tagline hidden, Start a Project + MENU fit with zero overflow
    await page.setViewportSize({ width: 768, height: 900 })
    await page.waitForTimeout(100)
    const tabletState = await page.evaluate(() => {
      const tagline = document.querySelector<HTMLElement>('.nav-tagline')
      return {
        taglineHidden: tagline ? getComputedStyle(tagline).display === 'none' : true,
        overflow: document.documentElement.scrollWidth > document.documentElement.clientWidth,
      }
    })
    expect(tabletState.taglineHidden).toBe(true)
    expect(tabletState.overflow).toBe(false)

    // 5. Mobile 360px: tagline hidden, Start shortens visually to "START" (accessible name "Start a Project"), zero overflow
    await page.setViewportSize({ width: 360, height: 800 })
    await page.waitForTimeout(100)
    const mobileState = await page.evaluate(() => {
      const tagline = document.querySelector<HTMLElement>('.nav-tagline')
      const start = document.querySelector<HTMLAnchorElement>('a.nav-start-btn')
      const rest = start?.querySelector<HTMLElement>('.nav-start-rest')
      return {
        taglineHidden: tagline ? getComputedStyle(tagline).display === 'none' : true,
        restHidden: rest ? getComputedStyle(rest).display === 'none' : false,
        startAriaLabel: start?.getAttribute('aria-label'),
        overflow: document.documentElement.scrollWidth > document.documentElement.clientWidth,
      }
    })
    expect(mobileState.taglineHidden).toBe(true)
    expect(mobileState.restHidden).toBe(true)
    expect(mobileState.startAriaLabel).toBe('Start a Project')
    expect(mobileState.overflow).toBe(false)

    // 5b. Assert 360px computed colors, contrast >= 4.5:1, and wordmark switching on dark & light sections
    await page.goto('/')
    await page.waitForSelector('#site-nav-dialog', { state: 'attached' })
    await page.evaluate(() => document.fonts.ready)
    await expect
      .poll(async () => page.locator('#site-header').getAttribute('data-theme'))
      .toBe('dark')
    await page.waitForTimeout(300)
    const darkColors360 = await inspectHeaderThemeColors('#000000')
    expect(darkColors360.startBg).toBe(darkColors360.brandBlueCss)
    expect(darkColors360.startContrast).toBeGreaterThanOrEqual(4.5)
    expect(darkColors360.menuBorderColor).toBe('rgb(255, 255, 255)')
    expect(darkColors360.menuContrast).toBeGreaterThanOrEqual(4.5)
    expect(darkColors360.wmLightDisplay).toBe('block')
    expect(darkColors360.wmNavyDisplay).toBe('none')

    await page.evaluate(() => {
      const s = document.getElementById('services')
      if (s)
        window.scrollTo({
          top: s.getBoundingClientRect().top + window.scrollY + 80,
          behavior: 'instant',
        })
    })
    await expect
      .poll(async () => page.locator('#site-header').getAttribute('data-theme'))
      .toBe('light')
    await page.waitForTimeout(300)
    const lightColors360 = await inspectHeaderThemeColors('#f5f5f7')
    expect(lightColors360.startBg).toBe(lightColors360.brandNavyCss)
    expect(lightColors360.startContrast).toBeGreaterThanOrEqual(4.5)
    expect(lightColors360.menuBorderColor).toBe(lightColors360.brandNavyCss)
    expect(lightColors360.menuFg).toBe(lightColors360.brandNavyCss)
    expect(lightColors360.menuContrast).toBeGreaterThanOrEqual(4.5)
    expect(lightColors360.wmLightDisplay).toBe('none')
    expect(lightColors360.wmNavyDisplay).toBe('block')

    // 6. Reduced motion: bracket animation disabled, overlay uses fade without transform slide
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.reload()
    await page.waitForSelector('#site-nav-dialog', { state: 'attached' })
    const reducedState = await page.evaluate(() => {
      const corner = document.querySelector<HTMLElement>('.nav-bracket-corner')
      const overlay = document.getElementById('site-nav-dialog')
      const item = overlay?.querySelector<HTMLElement>('.nav-overlay-item')
      return {
        cornerAnim: corner ? getComputedStyle(corner).animationName : '',
        overlayTransform: overlay ? getComputedStyle(overlay).transform : '',
        itemTransform: item ? getComputedStyle(item).transform : '',
      }
    })
    expect(reducedState.cornerAnim).toBe('none')
    expect(reducedState.overlayTransform).toBe('none')
    expect(reducedState.itemTransform).toBe('none')
    expect(consoleErrors).toEqual([])
  })
})

test.describe('Hero BracketLabel & Process Timeline Visual Polish', () => {
  test('verifies Hero BracketLabel parity, centering, contrast & reduced-motion and ProcessTimeline single icons, edge dots, SVG connectors, playhead sweep (0%/50%/100%), final gutter, and 360px layout', async ({
    page,
    request,
  }) => {
    const health = await request.get('/api/health')
    test.skip(!health.ok(), 'Skipped when database is not configured (e.g. secretless CI)')

    const consoleErrors: string[] = []
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text())
    })

    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto('/')
    await page.evaluate(() => document.fonts.ready)
    await page.waitForTimeout(1200)

    // 1. Hero BracketLabel checks at 1440px (matches navbar label typography, no paragraph, no pill badge, zero gap to next section)
    const heroMetrics1440 = await page.evaluate(() => {
      const hero = document.getElementById('hero')
      const label = hero?.querySelector<HTMLElement>('.hero-bracket-label')
      const navTag = document.querySelector<HTMLElement>('.nav-tagline')
      const nextSec = hero?.nextElementSibling
      if (!hero || !label || !navTag) return null

      const s = getComputedStyle(label)
      const ns = getComputedStyle(navTag)
      const hBg = getComputedStyle(hero).backgroundColor
      const labelRect = label.getBoundingClientRect()
      const heroRect = hero.getBoundingClientRect()
      const nextRect = nextSec?.getBoundingClientRect() ?? null

      const parseRgba = (c: string): [number, number, number, number] => {
        const m = c.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)/i)
        return m ? [+m[1]!, +m[2]!, +m[3]!, m[4] !== undefined ? +m[4] : 1] : [0, 0, 0, 1]
      }
      const srgb = (c: number) => {
        const v = c / 255
        return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)
      }
      const lum = (r: number, g: number, b: number) =>
        0.2126 * srgb(r) + 0.7152 * srgb(g) + 0.0722 * srgb(b)

      const fg = parseRgba(s.color)
      const bg = parseRgba(hBg)
      const blended: [number, number, number] = [
        fg[0] * fg[3] + bg[0] * (1 - fg[3]),
        fg[1] * fg[3] + bg[1] * (1 - fg[3]),
        fg[2] * fg[3] + bg[2] * (1 - fg[3]),
      ]
      const l1 = lum(blended[0], blended[1], blended[2])
      const l2 = lum(bg[0], bg[1], bg[2])
      const contrast = (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05)

      const heroText = hero.textContent ?? ''
      const h1Text = hero.querySelector('h1')?.textContent ?? ''
      const heroNonHeadingText = heroText.replace(h1Text, '')
      const techMatches = heroNonHeadingText.match(/\bTech\b/g)?.length ?? 0
      const creativeMatches = heroNonHeadingText.match(/\bCreative\b/g)?.length ?? 0
      const agencyMatches = heroNonHeadingText.match(/\bAgency\b/g)?.length ?? 0
      const brackets = Array.from(label.querySelectorAll('.bracket-label-bracket'))
      const seps = Array.from(label.querySelectorAll('.bracket-label-sep'))

      return {
        hasOldParagraph: heroText.includes('We craft exceptional digital experiences'),
        hasRemovedHeroButtons: hero.querySelectorAll('a, button').length > 0,
        badgeCount: hero.querySelectorAll('.hero-badge').length,
        taglineParagraphCount: hero.querySelectorAll('.hero-tagline-text').length,
        headlineToLabelGapPx: (() => {
          const head = hero.querySelector<HTMLElement>('.hero-headline-wrap')
          return head ? Math.abs(labelRect.top - head.getBoundingClientRect().bottom) : 0
        })(),
        labelToStatsGapPx: (() => {
          const statsWrap = hero.querySelector<HTMLElement>('.hero-stat-item')?.parentElement
          return statsWrap ? Math.abs(statsWrap.getBoundingClientRect().top - labelRect.bottom) : 56
        })(),
        techMatches,
        creativeMatches,
        agencyMatches,
        bracketsHidden:
          brackets.length === 2 && brackets.every((b) => b.getAttribute('aria-hidden') === 'true'),
        sepsHidden:
          seps.length === 2 && seps.every((el) => el.getAttribute('aria-hidden') === 'true'),
        labelStyle: {
          fontFamily: s.fontFamily,
          fontWeight: s.fontWeight,
          fontSize: s.fontSize,
          lineHeight: s.lineHeight,
          letterSpacing: s.letterSpacing,
          textTransform: s.textTransform,
          color: s.color,
        },
        navStyle: {
          fontFamily: ns.fontFamily,
          fontWeight: ns.fontWeight,
          fontSize: ns.fontSize,
          lineHeight: ns.lineHeight,
          letterSpacing: ns.letterSpacing,
          textTransform: ns.textTransform,
          color: ns.color,
        },
        contrast,
        centerDeltaPx: Math.abs((labelRect.left + labelRect.right) / 2 - 1440 / 2),
        withinViewport: labelRect.left >= 0 && labelRect.right <= 1440,
        nextGapPx: nextRect ? Math.abs(nextRect.top - heroRect.bottom) : 0,
      }
    })
    expect(heroMetrics1440).not.toBeNull()
    expect(heroMetrics1440?.hasOldParagraph).toBe(false)
    expect(heroMetrics1440?.hasRemovedHeroButtons).toBe(false)
    expect(heroMetrics1440?.badgeCount).toBe(0)
    expect(heroMetrics1440?.taglineParagraphCount).toBe(0)
    expect(heroMetrics1440?.headlineToLabelGapPx).toBeGreaterThanOrEqual(72)
    expect(heroMetrics1440?.headlineToLabelGapPx).toBeLessThanOrEqual(80)
    expect(heroMetrics1440?.labelToStatsGapPx).toBeGreaterThanOrEqual(52)
    expect(heroMetrics1440?.labelToStatsGapPx).toBeLessThanOrEqual(60)
    expect(heroMetrics1440?.techMatches).toBe(1)
    expect(heroMetrics1440?.creativeMatches).toBe(1)
    expect(heroMetrics1440?.agencyMatches).toBe(1)
    expect(heroMetrics1440?.bracketsHidden).toBe(true)
    expect(heroMetrics1440?.sepsHidden).toBe(true)
    expect(heroMetrics1440?.labelStyle).toEqual(heroMetrics1440?.navStyle)
    expect(heroMetrics1440?.contrast).toBeGreaterThanOrEqual(4.5)
    expect(heroMetrics1440?.centerDeltaPx).toBeLessThanOrEqual(1)
    expect(heroMetrics1440?.withinViewport).toBe(true)
    expect(heroMetrics1440?.nextGapPx).toBeLessThanOrEqual(1)

    // 2. Process Timeline desktop verification at 0%, 50%, 100%
    const processBox = await page.locator('#process').evaluate((el) => {
      const r = el.getBoundingClientRect()
      return { top: r.top + window.scrollY, height: r.height }
    })
    const scrollSpan = Math.max(100, processBox.height - 900)

    const readTimelineSnapshot = async () =>
      page.evaluate(() => {
        const srgb = (c: number) => {
          const v = c / 255
          return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)
        }
        const lum = (r: number, g: number, b: number) =>
          0.2126 * srgb(r) + 0.7152 * srgb(g) + 0.0722 * srgb(b)
        const contrastOnBlack = (col: string, op = 1) => {
          const m = col.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([0-9.]+))?\)/i)
          if (!m) return 0
          const a = (m[4] !== undefined ? +m[4] : 1) * op
          const l1 = lum(Math.round(+m[1]! * a), Math.round(+m[2]! * a), Math.round(+m[3]! * a))
          return (l1 + 0.05) / 0.05
        }

        const board = document.querySelector<HTMLElement>('.process-board')!
        const boardRect = board.getBoundingClientRect()
        const playheadLine = document.querySelector<HTMLElement>('.process-playhead-line')
        const playheadX = playheadLine ? playheadLine.getBoundingClientRect().left : null

        const weekLabels = Array.from(
          document.querySelectorAll<HTMLElement>('.process-week-col-label')
        ).map((el) => ({
          text: el.textContent?.trim() ?? '',
          fontSizePx: parseFloat(getComputedStyle(el).fontSize),
          opacity: Number(getComputedStyle(el).opacity),
          contrast: contrastOnBlack(
            getComputedStyle(el).color,
            Number(getComputedStyle(el).opacity)
          ),
        }))

        const items = Array.from(document.querySelectorAll<HTMLElement>('.process-step-item'))
        const bars = items.map((item) => {
          const slot = item.querySelector<HTMLElement>('.process-card-slot')!
          const fill = item.querySelector<HTMLElement>('.process-card-fill')!
          const surface = item.querySelector<HTMLElement>('.process-card-surface')!
          const dotStart = item.querySelector<HTMLElement>('.process-dot-start')!
          const dotEnd = item.querySelector<HTMLElement>('.process-dot-end')!
          const fr = fill.getBoundingClientRect()
          const dsr = dotStart.getBoundingClientRect()
          const der = dotEnd.getBoundingClientRect()
          return {
            tileIcons: item.querySelectorAll('.process-icon-tile svg').length,
            titleIcons: item.querySelectorAll('.process-step-title svg').length,
            slotOpacity: Number(getComputedStyle(slot).opacity),
            surfaceOpacity: Number(getComputedStyle(surface).opacity),
            dotStartErrX: Math.abs(dsr.left + dsr.width / 2 - fr.left),
            dotStartErrY: Math.abs(dsr.top + dsr.height / 2 - fr.top),
            dotEndErrX: Math.abs(der.left + der.width / 2 - fr.right),
            dotEndErrY: Math.abs(der.top + der.height / 2 - fr.top),
            rightInsetPx: Math.round((boardRect.right - fr.right) * 10) / 10,
          }
        })

        const connSvg = document.querySelector<SVGElement>('svg.process-connectors')
        const connPaths = Array.from(
          document.querySelectorAll<SVGPathElement>(
            'svg.process-connectors path.process-connector-path'
          )
        ).map((p) => ({
          dashOffset: parseFloat(getComputedStyle(p).strokeDashoffset || '0'),
          opacity: Number(getComputedStyle(p).opacity),
        }))

        return {
          playheadX,
          weekLabels,
          bars,
          connSvgHidden: connSvg?.getAttribute('aria-hidden') === 'true',
          connPaths,
        }
      })

    // 0% scroll
    await page.evaluate((y) => window.scrollTo({ top: y, behavior: 'instant' }), processBox.top)
    await page.waitForTimeout(450)
    const snap0 = await readTimelineSnapshot()
    expect(snap0.weekLabels.map((w) => w.text)).toEqual([
      'Week 1',
      'Week 2',
      'Week 3',
      'Week 4',
      'Week 5',
      'Week 6',
      'Week 7',
      'Week 8',
    ])
    expect(snap0.weekLabels[0]!.fontSizePx).toBeGreaterThanOrEqual(12)
    expect(snap0.connSvgHidden).toBe(true)
    expect(snap0.connPaths.length).toBe(snap0.bars.length - 1)
    for (const bar of snap0.bars) {
      expect(bar.tileIcons).toBe(1)
      expect(bar.titleIcons).toBe(0)
      expect(bar.dotStartErrX).toBeLessThanOrEqual(1)
      expect(bar.dotStartErrY).toBeLessThanOrEqual(1)
      expect(bar.dotEndErrX).toBeLessThanOrEqual(1)
      expect(bar.dotEndErrY).toBeLessThanOrEqual(1)
    }

    // 50% scroll
    await page.evaluate(
      (y) => window.scrollTo({ top: y, behavior: 'instant' }),
      processBox.top + scrollSpan * 0.5
    )
    await page.waitForTimeout(550)
    const snap50 = await readTimelineSnapshot()
    expect(snap50.playheadX!).toBeGreaterThan(snap0.playheadX!)

    // 100% scroll
    await page.evaluate(
      (y) => window.scrollTo({ top: y, behavior: 'instant' }),
      processBox.top + scrollSpan
    )
    await page.waitForTimeout(600)
    const snap100 = await readTimelineSnapshot()
    expect(snap100.playheadX!).toBeGreaterThan(snap50.playheadX!)
    for (const bar of snap100.bars) {
      expect(bar.slotOpacity).toBeCloseTo(1, 2)
      expect(bar.surfaceOpacity).toBeCloseTo(1, 2)
    }
    expect(snap100.bars[snap100.bars.length - 1]!.rightInsetPx).toBeGreaterThanOrEqual(20)
    for (const wl of snap100.weekLabels) {
      expect(wl.opacity).toBeCloseTo(1, 2)
      expect(wl.contrast).toBeGreaterThanOrEqual(4.5)
    }
    for (const cp of snap100.connPaths) {
      expect(cp.opacity).toBeCloseTo(1, 2)
      expect(Math.abs(cp.dashOffset)).toBeLessThanOrEqual(1)
    }

    // 2b. Tablet 768px checks: Hero BracketLabel centered, within viewport, zero overflow, zero gap
    await page.setViewportSize({ width: 768, height: 1024 })
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }))
    await page.waitForTimeout(250)
    const tabletState = await page.evaluate(() => {
      const hero = document.getElementById('hero')
      const label = hero?.querySelector<HTMLElement>('.hero-bracket-label')
      const nextSec = hero?.nextElementSibling
      const r = label?.getBoundingClientRect()
      const hR = hero?.getBoundingClientRect()
      const nR = nextSec?.getBoundingClientRect()
      return {
        fontPx: label ? parseFloat(getComputedStyle(label).fontSize) : 0,
        centerDeltaPx: r ? Math.abs((r.left + r.right) / 2 - 768 / 2) : 999,
        withinViewport: Boolean(r && r.left >= 0 && r.right <= 768),
        nextGapPx: hR && nR ? Math.abs(nR.top - hR.bottom) : 0,
        overflow: document.documentElement.scrollWidth > document.documentElement.clientWidth,
      }
    })
    expect(tabletState.fontPx).toBeGreaterThanOrEqual(12)
    expect(tabletState.centerDeltaPx).toBeLessThanOrEqual(1)
    expect(tabletState.withinViewport).toBe(true)
    expect(tabletState.nextGapPx).toBeLessThanOrEqual(1)
    expect(tabletState.overflow).toBe(false)

    // 3. Mobile 360px checks: Hero BracketLabel centered on one line within side padding, zero overflow, zero gap
    await page.setViewportSize({ width: 360, height: 800 })
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }))
    await page.waitForTimeout(250)
    const mobileState = await page.evaluate(() => {
      const hero = document.getElementById('hero')
      const label = hero?.querySelector<HTMLElement>('.hero-bracket-label')
      const nextSec = hero?.nextElementSibling
      const r = label?.getBoundingClientRect()
      const hR = hero?.getBoundingClientRect()
      const nR = nextSec?.getBoundingClientRect()
      return {
        labelFontPx: label ? parseFloat(getComputedStyle(label).fontSize) : 0,
        labelHeightPx: r?.height ?? 999,
        centerDeltaPx: r ? Math.abs((r.left + r.right) / 2 - 360 / 2) : 999,
        withinViewport: Boolean(r && r.left >= 16 && r.right <= 344),
        nextGapPx: hR && nR ? Math.abs(nR.top - hR.bottom) : 0,
        overflow: document.documentElement.scrollWidth > document.documentElement.clientWidth,
        processIcons: Array.from(document.querySelectorAll('#process .process-icon-tile svg'))
          .length,
        processTitleIcons: Array.from(document.querySelectorAll('#process .process-step-title svg'))
          .length,
      }
    })
    expect(mobileState.labelFontPx).toBeGreaterThanOrEqual(12)
    expect(mobileState.labelHeightPx).toBeLessThanOrEqual(mobileState.labelFontPx * 1.4)
    expect(mobileState.centerDeltaPx).toBeLessThanOrEqual(1)
    expect(mobileState.withinViewport).toBe(true)
    expect(mobileState.nextGapPx).toBeLessThanOrEqual(1)
    expect(mobileState.overflow).toBe(false)
    expect(mobileState.processIcons).toBeGreaterThan(0)
    expect(mobileState.processTitleIcons).toBe(0)

    // 4. Reduced motion checks: Hero BracketLabel visible immediately with no motion & Process final state rendered immediately
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.reload()
    await page.waitForSelector('.hero-bracket-label', { state: 'attached' })
    await page.evaluate(() => document.fonts.ready)
    await page.waitForTimeout(100)
    const reducedState = await page.evaluate(() => {
      const motionWrap = document.querySelector<HTMLElement>('.hero-bracket-label-motion')
      const surfaces = Array.from(
        document.querySelectorAll<HTMLElement>('#process .process-card-surface')
      ).map((el) => Number(getComputedStyle(el).opacity))
      return {
        labelOpacity: motionWrap ? Number(getComputedStyle(motionWrap).opacity) : 0,
        labelTransform: motionWrap ? getComputedStyle(motionWrap).transform : '',
        surfaces,
      }
    })
    expect(reducedState.labelOpacity).toBe(1)
    expect(reducedState.labelTransform).toBe('none')
    for (const op of reducedState.surfaces) {
      expect(op).toBe(1)
    }

    expect(consoleErrors).toEqual([])
  })
})
