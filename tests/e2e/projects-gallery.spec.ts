import { test, expect } from '@playwright/test'
import { eq, inArray } from 'drizzle-orm'
import { db, media, projectMedia, projects } from '../../src/db'

test.describe.configure({ mode: 'serial' })

async function triggerProjectsCacheRevalidation(
  page: import('@playwright/test').Page,
  preferredTitle?: string
): Promise<void> {
  await page.goto('/admin/projects')
  const card = preferredTitle
    ? page.locator('.glass-dark', { hasText: preferredTitle }).first()
    : page.locator('.glass-dark').first()
  const editBtn = card.getByRole('button', { name: /^Edit$/ })
  if ((await editBtn.count()) > 0) {
    await editBtn.click()
    await page.getByRole('button', { name: /^Save Project$/ }).click()
    await expect(page.getByText('Project saved.')).toBeVisible()
  }
}

test.describe('Projects horizontal card gallery', () => {
  test('ignores ?previewProjects=1 in production build', async ({ page, request }) => {
    const health = await request.get('/api/health')
    test.skip(!health.ok(), 'Skipped when database is not configured')

    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto('/?previewProjects=1')
    await expect(page.getByText('Sample Project One Overview')).toHaveCount(0)
    await expect(page.locator('a[href="/projects/preview-project-01"]')).toHaveCount(0)
  })

  test('pins, slides, unpins, focuses off-screen cards, and renders 360px & reduced-motion layouts', async ({
    page,
    request,
  }) => {
    test.setTimeout(90_000)
    const health = await request.get('/api/health')
    test.skip(!health.ok(), 'Skipped when database is not configured')

    const adminEmail = process.env.ADMIN_EMAIL
    const adminPassword = process.env.ADMIN_PASSWORD
    test.skip(!adminEmail || !adminPassword, 'Skipped without ADMIN_EMAIL/ADMIN_PASSWORD')

    const errors: string[] = []
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text())
    })

    const ts = Date.now()
    const [insertedMedia] = await db
      .insert(media)
      .values({
        publicId: `stim-test/e2e-gallery-${ts}`,
        url: '/brand/generated/og-image.png',
        secureUrl: '/brand/generated/og-image.png',
        resourceType: 'image',
        format: 'png',
        bytes: 15000,
        width: 1200,
        height: 630,
        altText: 'E2E gallery card cover',
        folder: 'stim-test',
      })
      .returning({ id: media.id })
    const tempMediaId = insertedMedia!.id

    const createdProjectIds: string[] = []
    for (let i = 1; i <= 6; i++) {
      const num = String(i).padStart(2, '0')
      const [row] = await db
        .insert(projects)
        .values({
          slug: `e2e-gallery-${ts}-${num}`,
          numberLabel: num,
          category: 'Digital Product',
          title: `E2E Gallery Project ${num} Showcase`,
          summary: `Temporary E2E gallery project ${num}.`,
          status: 'published',
          sortOrder: 50 + i,
        })
        .returning({ id: projects.id })
      createdProjectIds.push(row!.id)
      // Leave card 6 without an image to verify no-image card fallback too
      if (i < 6) {
        await db.insert(projectMedia).values({
          projectId: row!.id,
          mediaId: tempMediaId,
          slot: 'c2',
          altText: `Gallery cover ${num}`,
          sortOrder: 0,
        })
      }
    }

    try {
      await page.goto('/login')
      await page.getByLabel('Email').fill(adminEmail!)
      await page.getByLabel('Password').fill(adminPassword!)
      await page.getByRole('button', { name: /sign in/i }).click()
      await expect(page).toHaveURL(/\/admin/)
      await triggerProjectsCacheRevalidation(page, `E2E Gallery Project 01 Showcase`)

      // 1. Desktop 1440px: 0%, 50%, 100%, unpin, closing block, keyboard focus
      await page.setViewportSize({ width: 1440, height: 900 })
      await page.goto('/')

      const section = page.locator('#projects')
      await expect(section).toBeAttached()
      await expect(section).toHaveAttribute('data-projects-mode', 'pinned')

      const trackContainer = section.locator('.projects-track-container')
      const stage = section.locator('.projects-sticky-stage')
      const track = section.locator('.projects-card-track')
      const closingBlock = section.locator('.projects-closing-block')

      const containerBox = await trackContainer.boundingBox()
      expect(containerBox).not.toBeNull()
      if (!containerBox) return

      const scrollSpan = Math.max(200, containerBox.height - 900)

      const getTranslateX = () =>
        track.evaluate((el) => {
          const tf = getComputedStyle(el).transform
          if (!tf || tf === 'none') return 0
          return new DOMMatrixReadOnly(tf).m41
        })

      // 0% of track
      await page.evaluate((y) => window.scrollTo({ top: y, behavior: 'instant' }), containerBox.y)
      await page.waitForTimeout(500)
      const stageTop0 = await stage.evaluate((el) => el.getBoundingClientRect().top)
      expect(Math.abs(stageTop0)).toBeLessThanOrEqual(2)
      const x0 = await getTranslateX()
      expect(Math.abs(x0)).toBeLessThan(15)

      // 50% of track
      await page.evaluate(
        (y) => window.scrollTo({ top: y, behavior: 'instant' }),
        containerBox.y + scrollSpan * 0.45
      )
      await page.waitForTimeout(700)
      const stageTop50 = await stage.evaluate((el) => el.getBoundingClientRect().top)
      expect(Math.abs(stageTop50)).toBeLessThanOrEqual(2)
      const x50 = await getTranslateX()
      expect(x50).toBeLessThan(-200)

      // 100% of track
      await page.evaluate(
        (y) => window.scrollTo({ top: y, behavior: 'instant' }),
        containerBox.y + scrollSpan
      )
      await page.waitForTimeout(800)
      const x100 = await getTranslateX()
      expect(x100).toBeLessThan(x50 - 150)

      // Past track: unpins cleanly upward and closing block follows immediately with zero gap
      await page.evaluate(
        (y) => window.scrollTo({ top: y, behavior: 'instant' }),
        containerBox.y + scrollSpan + 400
      )
      await page.waitForTimeout(300)
      const stageTopAfter = await stage.evaluate((el) => el.getBoundingClientRect().top)
      expect(stageTopAfter).toBeLessThan(-100)

      const gapBetweenTrackAndClosing = await page.evaluate(() => {
        const tc = document.querySelector('#projects .projects-track-container')
        const cb = document.querySelector('#projects .projects-closing-block')
        if (!tc || !cb) return 999
        return Math.abs(cb.getBoundingClientRect().top - tc.getBoundingClientRect().bottom)
      })
      expect(gapBetweenTrackAndClosing).toBeLessThanOrEqual(2)
      await expect(closingBlock.getByRole('link', { name: /All Case Studies/i })).toBeVisible()
      await expect(closingBlock.getByRole('link', { name: /Start a Project/i })).toBeVisible()

      // Keyboard focus on off-screen card brings it into viewport
      await page.evaluate((y) => window.scrollTo({ top: y, behavior: 'instant' }), containerBox.y)
      await page.waitForTimeout(400)
      const lastCardLink = section.locator('a.projects-card-link').last()
      await lastCardLink.focus()
      await expect
        .poll(
          async () => {
            const box = await lastCardLink.boundingBox()
            return Boolean(box && box.x >= -10 && box.x + box.width <= 1450)
          },
          { timeout: 3000 }
        )
        .toBe(true)

      const desktopOverflow = await page.evaluate(
        () => document.documentElement.scrollWidth > document.documentElement.clientWidth
      )
      expect(desktopOverflow).toBe(false)

      // 2. Mobile 360px: pinned horizontal scroll, ~78vw cards, <= 8 eager images, zero overflow
      await page.setViewportSize({ width: 360, height: 800 })
      await page.goto('/')
      const mobileSection = page.locator('#projects')
      await expect(mobileSection).toHaveAttribute('data-projects-mode', 'pinned')
      const firstCardWidth = await mobileSection
        .locator('.projects-card-item')
        .first()
        .evaluate((el) => el.getBoundingClientRect().width)
      expect(firstCardWidth).toBeGreaterThan(260)
      expect(firstCardWidth).toBeLessThan(300)

      const eagerImgs = await mobileSection
        .locator('img.projects-card-img[loading="eager"]')
        .count()
      expect(eagerImgs).toBeLessThanOrEqual(8)

      const mobileOverflow = await page.evaluate(
        () => document.documentElement.scrollWidth > document.documentElement.clientWidth
      )
      expect(mobileOverflow).toBe(false)

      // 3. Reduced motion: no pin and no slide, native scroll-snap strip
      await page.emulateMedia({ reducedMotion: 'reduce' })
      await page.setViewportSize({ width: 1440, height: 900 })
      await page.goto('/')
      const reducedSection = page.locator('#projects')
      await expect(reducedSection).toHaveAttribute('data-projects-mode', 'reduced')
      await expect(reducedSection.locator('.projects-sticky-stage')).toHaveCount(0)
      const snapType = await reducedSection
        .locator('.projects-reduced-strip')
        .evaluate((el) => getComputedStyle(el).scrollSnapType)
      expect(snapType).toContain('x')
    } finally {
      await db.delete(projects).where(inArray(projects.id, createdProjectIds))
      await db.delete(media).where(eq(media.id, tempMediaId))
      await page.emulateMedia({ reducedMotion: 'no-preference' })
      await page.setViewportSize({ width: 1440, height: 900 })
      await triggerProjectsCacheRevalidation(page)
    }

    expect(errors).toEqual([])
  })
})
