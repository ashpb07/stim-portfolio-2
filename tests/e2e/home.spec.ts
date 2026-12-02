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
})
