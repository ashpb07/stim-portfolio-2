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

  test('lights only the hovered hero letter on hover and clears on spaces and pointer leave', async ({
    page,
    request,
  }) => {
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
    await page.waitForTimeout(950)

    // 1. Hover a letter in line 1 ("E" in "WHERE", index 2)
    const line1Letter = heading.locator('[data-char-index="2"]')
    const line1Box = await line1Letter.boundingBox()
    expect(line1Box).not.toBeNull()
    if (!line1Box) return

    await page.mouse.move(line1Box.x + line1Box.width / 2, line1Box.y + line1Box.height / 2)
    await expect
      .poll(async () =>
        heading.evaluate((el) =>
          Array.from(el.querySelectorAll('[data-water-index][data-lit="true"]')).map((node) =>
            node.getAttribute('data-water-index')
          )
        )
      )
      .toEqual(['2'])

    // 2. Hover space between "WHERE" (last index 4) and "TECH" (first index 5) -> lights nothing
    const wordEndBox = await heading.locator('[data-char-index="4"]').boundingBox()
    const nextWordBox = await heading.locator('[data-char-index="5"]').boundingBox()
    expect(wordEndBox).not.toBeNull()
    expect(nextWordBox).not.toBeNull()
    if (wordEndBox && nextWordBox) {
      const gapX = (wordEndBox.x + wordEndBox.width + nextWordBox.x) / 2
      const gapY = wordEndBox.y + wordEndBox.height / 2
      await page.mouse.move(gapX, gapY)
      await expect
        .poll(async () => heading.locator('[data-water-index][data-lit="true"]').count())
        .toBe(0)
    }

    // 3. Hover a letter in line 2 ("C" in "CREATIVITY", index 14) -> only that letter is lit
    const line2Letter = heading.locator('[data-char-index="14"]')
    const line2Box = await line2Letter.boundingBox()
    expect(line2Box).not.toBeNull()
    if (!line2Box) return

    await page.mouse.move(line2Box.x + line2Box.width / 2, line2Box.y + line2Box.height / 2)
    await expect
      .poll(async () =>
        heading.evaluate((el) =>
          Array.from(el.querySelectorAll('[data-water-index][data-lit="true"]')).map((node) =>
            node.getAttribute('data-water-index')
          )
        )
      )
      .toEqual(['14'])

    // 4. Move away from headline -> removes active state
    await page.mouse.move(10, 10)
    await expect
      .poll(async () => heading.locator('[data-water-index][data-lit="true"]').count())
      .toBe(0)

    expect(errors).toEqual([])
  })
})
