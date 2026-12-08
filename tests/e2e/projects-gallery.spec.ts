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

      // Verify scaled card size (~39vw, 5:3 ratio, <= 62vh height) on 1440x900
      const desktopCardRect = await section
        .locator('.projects-card-item')
        .first()
        .evaluate((el) => {
          const r = el.getBoundingClientRect()
          return { width: r.width, height: r.height }
        })
      expect(desktopCardRect.width).toBeGreaterThan(540)
      expect(desktopCardRect.width).toBeLessThan(585)
      expect(desktopCardRect.width / desktopCardRect.height).toBeCloseTo(5 / 3, 1)
      expect(desktopCardRect.height).toBeLessThanOrEqual(900 * 0.62)

      // Verify title text stays left of the photo diagonal edge
      const textWithinSafeLeftZone = await section
        .locator('.projects-card-item')
        .first()
        .evaluate((el) => {
          const cardR = el.getBoundingClientRect()
          const textR = el.querySelector('.projects-card-text')?.getBoundingClientRect()
          if (!textR) return false
          return textR.right - cardR.left <= cardR.width * 0.48
        })
      expect(textWithinSafeLeftZone).toBe(true)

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

      // Closing block checks: compact link-only block, no ghost text, aligned with header container, zero gap to stage and next section
      const closingMetrics = await page.evaluate(() => {
        const sec = document.getElementById('projects')
        const next = sec?.nextElementSibling ?? null
        const headerWrap = document.querySelector('#projects .projects-header-wrap')
        const trackContainerEl = document.querySelector('#projects .projects-track-container')
        const stageEl = document.querySelector('#projects .projects-sticky-stage')
        const block = document.querySelector('#projects .projects-closing-block')
        const links = Array.from(document.querySelectorAll('#projects .projects-closing-block a'))
        const blockCs = block ? getComputedStyle(block) : null
        const nextCs = next ? getComputedStyle(next) : null
        const blockR = block?.getBoundingClientRect() ?? null
        const headerR = headerWrap?.getBoundingClientRect() ?? null
        const headerCs = headerWrap ? getComputedStyle(headerWrap) : null
        const headerInnerLeft =
          headerR && headerCs ? headerR.left + parseFloat(headerCs.paddingLeft) : 0
        const headerInnerRight =
          headerR && headerCs ? headerR.right - parseFloat(headerCs.paddingRight) : 0

        return {
          blockHeight: blockR ? blockR.height : 0,
          blockTop: blockR ? blockR.top : 0,
          blockBottom: blockR ? blockR.bottom : 0,
          paddingTop: blockCs?.paddingTop ?? '',
          paddingBottom: blockCs?.paddingBottom ?? '',
          ghostCount: document.querySelectorAll(
            '#projects .projects-closing-ghost, #projects .projects-closing-defs-svg, #projects .projects-closing-line-motion, #projects .projects-closing-sweep-layer'
          ).length,
          blockText: block?.textContent?.trim() ?? '',
          blockAriaHidden: block?.getAttribute('aria-hidden'),
          linkDetails: links.map((a) => {
            const r = a.getBoundingClientRect()
            return {
              href: a.getAttribute('href'),
              text: a.textContent?.trim() ?? '',
              ariaHidden: a.getAttribute('aria-hidden'),
              left: r.left,
              right: r.right,
              top: r.top,
              bottom: r.bottom,
            }
          }),
          headerInnerLeft,
          headerInnerRight,
          trackContainerBottom: trackContainerEl?.getBoundingClientRect().bottom ?? 0,
          stageBottom: stageEl?.getBoundingClientRect().bottom ?? 0,
          nextTop: next?.getBoundingClientRect().top ?? null,
          nextMarginTop: nextCs?.marginTop ?? null,
          secBottom: sec?.getBoundingClientRect().bottom ?? 0,
        }
      })

      expect(closingMetrics.ghostCount).toBe(0)
      expect(closingMetrics.blockAriaHidden).toBeNull()
      expect(closingMetrics.blockText).not.toContain('OUR')
      expect(closingMetrics.blockText).not.toContain('WORK')
      expect(closingMetrics.blockText).not.toContain('PROJECTS')
      expect(closingMetrics.paddingTop).toBe('48px')
      expect(closingMetrics.paddingBottom).toBe('48px')
      expect(closingMetrics.blockHeight).toBeLessThan(200)
      expect(closingMetrics.linkDetails).toHaveLength(2)
      expect(closingMetrics.linkDetails[0]?.href).toBe('/projects')
      expect(closingMetrics.linkDetails[0]?.text).toContain('All Case Studies')
      expect(closingMetrics.linkDetails[0]?.ariaHidden).toBeNull()
      expect(closingMetrics.linkDetails[1]?.href).toBe('#contact')
      expect(closingMetrics.linkDetails[1]?.text).toContain('Start a Project')
      expect(closingMetrics.linkDetails[1]?.ariaHidden).toBeNull()

      // Left/right aligned on same baseline matching section heading container
      expect(closingMetrics.linkDetails[0]!.left).toBeLessThan(closingMetrics.linkDetails[1]!.left)
      expect(
        Math.abs(closingMetrics.linkDetails[0]!.top - closingMetrics.linkDetails[1]!.top)
      ).toBeLessThanOrEqual(2)
      expect(
        Math.abs(closingMetrics.linkDetails[0]!.left - closingMetrics.headerInnerLeft)
      ).toBeLessThanOrEqual(2)
      expect(
        Math.abs(closingMetrics.linkDetails[1]!.right - closingMetrics.headerInnerRight)
      ).toBeLessThanOrEqual(2)

      // Closing block follows pinned stage with zero gap and flows straight into next section
      expect(
        Math.abs(closingMetrics.blockTop - closingMetrics.trackContainerBottom)
      ).toBeLessThanOrEqual(2)
      expect(Math.abs(closingMetrics.blockTop - closingMetrics.stageBottom)).toBeLessThanOrEqual(2)
      expect(Math.abs(closingMetrics.secBottom - closingMetrics.blockBottom)).toBeLessThanOrEqual(2)
      if (closingMetrics.nextTop !== null) {
        expect(closingMetrics.secBottom).toBeLessThanOrEqual(closingMetrics.nextTop + 2)
        if (closingMetrics.nextMarginTop === '0px') {
          expect(Math.abs(closingMetrics.nextTop - closingMetrics.blockBottom)).toBeLessThanOrEqual(
            2
          )
        }
      }

      // Keyboard reachability for closing links
      const closingCaseStudyLink = closingBlock.getByRole('link', { name: /All Case Studies/i })
      const closingStartLink = closingBlock.getByRole('link', { name: /Start a Project/i })
      await closingCaseStudyLink.focus()
      await expect(closingCaseStudyLink).toBeFocused()
      await closingStartLink.focus()
      await expect(closingStartLink).toBeFocused()

      // At 100% of track, closing block sits flush against the bottom of the pinned stage (0px gap)
      await page.evaluate(
        (y) => window.scrollTo({ top: y, behavior: 'instant' }),
        containerBox.y + scrollSpan
      )
      await page.waitForTimeout(500)
      const stageToClosingGap = await page.evaluate(() => {
        const stageEl = document.querySelector('#projects .projects-sticky-stage')
        const cb = document.querySelector('#projects .projects-closing-block')
        if (!stageEl || !cb) return 999
        return cb.getBoundingClientRect().top - stageEl.getBoundingClientRect().bottom
      })
      expect(Math.abs(stageToClosingGap)).toBeLessThanOrEqual(2)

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

      // Short laptop 1366x650 check: card height <= 62vh, entire zig-zag row fits inside stage, zero overflow
      await page.setViewportSize({ width: 1366, height: 650 })
      await page.waitForTimeout(350)
      const laptopTrackTop = await trackContainer.evaluate(
        (el) => el.getBoundingClientRect().top + window.scrollY
      )
      await page.evaluate((y) => window.scrollTo({ top: y, behavior: 'instant' }), laptopTrackTop)
      await page.waitForTimeout(350)
      const laptopChecks = await page.evaluate(() => {
        const cards = Array.from(document.querySelectorAll('#projects .projects-card-item'))
        const rects = cards.map((c) => c.getBoundingClientRect())
        const minTop = Math.min(...rects.map((r) => r.top))
        const maxBottom = Math.max(...rects.map((r) => r.bottom))
        const first = rects[0]
        return {
          width: first?.width ?? 0,
          height: first?.height ?? 0,
          minTop,
          maxBottom,
          overflow: document.documentElement.scrollWidth > document.documentElement.clientWidth,
        }
      })
      expect(laptopChecks.width).toBeGreaterThan(510)
      expect(laptopChecks.height).toBeLessThanOrEqual(650 * 0.62 + 1)
      expect(laptopChecks.minTop).toBeGreaterThanOrEqual(0)
      expect(laptopChecks.maxBottom).toBeLessThanOrEqual(650)
      expect(laptopChecks.overflow).toBe(false)

      // Tablet 768px check: closing block visible, links aligned left/right without overflow
      await page.setViewportSize({ width: 768, height: 900 })
      await page.waitForTimeout(250)
      const tabletOverflow = await page.evaluate(
        () => document.documentElement.scrollWidth > document.documentElement.clientWidth
      )
      expect(tabletOverflow).toBe(false)
      const tabletClosingRects = await section
        .locator('.projects-closing-link')
        .evaluateAll((els) => els.map((e) => e.getBoundingClientRect()))
      expect(tabletClosingRects).toHaveLength(2)
      expect(tabletClosingRects[0]!.x).toBeLessThan(tabletClosingRects[1]!.x)
      expect(Math.abs(tabletClosingRects[0]!.y - tabletClosingRects[1]!.y)).toBeLessThanOrEqual(4)

      // 2. Mobile 360px: pinned horizontal scroll, ~82vw cards, <= 8 eager images, zero overflow
      await page.setViewportSize({ width: 360, height: 800 })
      await page.goto('/')
      const mobileSection = page.locator('#projects')
      await expect(mobileSection).toHaveAttribute('data-projects-mode', 'pinned')
      const mobileCardRect = await mobileSection
        .locator('.projects-card-item')
        .first()
        .evaluate((el) => {
          const r = el.getBoundingClientRect()
          return { width: r.width, height: r.height }
        })
      expect(mobileCardRect.width).toBeGreaterThan(285)
      expect(mobileCardRect.width).toBeLessThan(310)
      expect(mobileCardRect.width / mobileCardRect.height).toBeCloseTo(5 / 3, 1)

      const eagerImgs = await mobileSection
        .locator('img.projects-card-img[loading="eager"]')
        .count()
      expect(eagerImgs).toBeLessThanOrEqual(8)

      const mobileOverflow = await page.evaluate(
        () => document.documentElement.scrollWidth > document.documentElement.clientWidth
      )
      expect(mobileOverflow).toBe(false)

      // Mobile closing block: 32px padding, exactly 2 links, no overlap, no overflow, next section immediately below
      const mobileClosingInfo = await page.evaluate(() => {
        const sec = document.getElementById('projects')
        const next = sec?.nextElementSibling ?? null
        const block = document.querySelector('#projects .projects-closing-block')
        const links = Array.from(document.querySelectorAll('#projects .projects-closing-block a'))
        const cs = block ? getComputedStyle(block) : null
        const nextCs = next ? getComputedStyle(next) : null
        return {
          paddingTop: cs?.paddingTop ?? '',
          paddingBottom: cs?.paddingBottom ?? '',
          ghostCount: document.querySelectorAll(
            '#projects .projects-closing-ghost, #projects .projects-closing-defs-svg'
          ).length,
          blockBottom: block?.getBoundingClientRect().bottom ?? 0,
          nextTop: next?.getBoundingClientRect().top ?? null,
          nextMarginTop: nextCs?.marginTop ?? null,
          rects: links.map((e) => {
            const r = e.getBoundingClientRect()
            return { left: r.left, right: r.right, top: r.top, bottom: r.bottom }
          }),
        }
      })
      expect(mobileClosingInfo.ghostCount).toBe(0)
      expect(mobileClosingInfo.paddingTop).toBe('32px')
      expect(mobileClosingInfo.paddingBottom).toBe('32px')
      expect(mobileClosingInfo.rects).toHaveLength(2)
      const [mR0, mR1] = mobileClosingInfo.rects
      expect(mR0!.left).toBeGreaterThanOrEqual(0)
      expect(mR0!.right).toBeLessThanOrEqual(360)
      expect(mR1!.left).toBeGreaterThanOrEqual(0)
      expect(mR1!.right).toBeLessThanOrEqual(360)
      const mobileLinksIntersect =
        mR0!.left < mR1!.right &&
        mR0!.right > mR1!.left &&
        mR0!.top < mR1!.bottom &&
        mR0!.bottom > mR1!.top
      expect(mobileLinksIntersect).toBe(false)
      if (Math.abs(mR0!.top - mR1!.top) <= 4) {
        expect(mR0!.right).toBeLessThanOrEqual(mR1!.left)
      } else {
        expect(Math.abs(mR0!.left - mR1!.left)).toBeLessThanOrEqual(2)
        expect(Math.abs(mR1!.top - mR0!.bottom - 16)).toBeLessThanOrEqual(2)
      }
      if (mobileClosingInfo.nextTop !== null && mobileClosingInfo.nextMarginTop === '0px') {
        expect(
          Math.abs(mobileClosingInfo.nextTop - mobileClosingInfo.blockBottom)
        ).toBeLessThanOrEqual(2)
      }

      // 3. Reduced motion: no pin and no slide, native scroll-snap strip, static closing links with no ghost text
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
      await expect(reducedSection.locator('.projects-closing-ghost')).toHaveCount(0)
      await expect(reducedSection.locator('.projects-closing-block a')).toHaveCount(2)
    } finally {
      await db.delete(projects).where(inArray(projects.id, createdProjectIds))
      await db.delete(media).where(eq(media.id, tempMediaId))
      await page.emulateMedia({ reducedMotion: 'no-preference' })
      await page.setViewportSize({ width: 1440, height: 900 })
      await triggerProjectsCacheRevalidation(page)
    }

    expect(errors).toEqual([])
  })

  test('renders 3 published projects at 1440px as pinned horizontal scroll with non-intersecting cards ordered 01, 02, 03 left to right', async ({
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
    const previouslyPublishedRows = await db
      .select({ id: projects.id })
      .from(projects)
      .where(eq(projects.status, 'published'))
    const previouslyPublishedIds = previouslyPublishedRows.map((r) => r.id)

    if (previouslyPublishedIds.length > 0) {
      await db
        .update(projects)
        .set({ status: 'draft' })
        .where(inArray(projects.id, previouslyPublishedIds))
    }

    const [insertedMedia] = await db
      .insert(media)
      .values({
        publicId: `stim-test/e2e-three-${ts}`,
        url: '/brand/generated/og-image.png',
        secureUrl: '/brand/generated/og-image.png',
        resourceType: 'image',
        format: 'png',
        bytes: 15000,
        width: 1200,
        height: 630,
        altText: 'E2E 3-card cover',
        folder: 'stim-test',
      })
      .returning({ id: media.id })
    const tempMediaId = insertedMedia!.id

    // Intentionally insert mismatched DB numberLabels (02, 01, 03) ordered by sortOrder (0, 1, 2)
    // to prove the gallery follows admin sortOrder and renders 01, 02, 03 left to right.
    const specs = [
      { slug: `e2e-three-${ts}-first`, title: 'First Sorted Alpha', storedNum: '02', sortOrder: 0 },
      {
        slug: `e2e-three-${ts}-second`,
        title: 'Second Sorted Beta',
        storedNum: '01',
        sortOrder: 1,
      },
      { slug: `e2e-three-${ts}-third`, title: 'Third Sorted Gamma', storedNum: '03', sortOrder: 2 },
    ]
    const createdIds: string[] = []
    for (const spec of specs) {
      const [row] = await db
        .insert(projects)
        .values({
          slug: spec.slug,
          numberLabel: spec.storedNum,
          category: 'Web Platform',
          title: spec.title,
          summary: `Temporary 3-project test row: ${spec.title}.`,
          status: 'published',
          sortOrder: spec.sortOrder,
        })
        .returning({ id: projects.id })
      createdIds.push(row!.id)
      await db.insert(projectMedia).values({
        projectId: row!.id,
        mediaId: tempMediaId,
        slot: 'c2',
        altText: `${spec.title} cover`,
        sortOrder: 0,
      })
    }

    try {
      await page.goto('/login')
      await page.getByLabel('Email').fill(adminEmail!)
      await page.getByLabel('Password').fill(adminPassword!)
      await page.getByRole('button', { name: /sign in/i }).click()
      await expect(page).toHaveURL(/\/admin/)
      await triggerProjectsCacheRevalidation(page, 'First Sorted Alpha')

      await page.setViewportSize({ width: 1440, height: 900 })
      await page.goto('/', { waitUntil: 'networkidle' })
      await page.evaluate(() => document.fonts.ready)
      await page.waitForTimeout(350)

      const section = page.locator('#projects')
      await expect(section).toBeAttached()
      await expect(section).toHaveAttribute('data-projects-mode', 'pinned')
      await expect(section.locator('.projects-static-wrap')).toHaveCount(0)

      const stage = section.locator('.projects-sticky-stage')
      const trackContainer = section.locator('.projects-track-container')
      const track = section.locator('.projects-card-track')
      await expect(stage).toHaveCount(1)

      const getPinRange = () =>
        trackContainer.evaluate((el) => {
          const r = el.getBoundingClientRect()
          return {
            pinStartY: r.top + window.scrollY,
            scrollSpan: Math.max(200, r.height - window.innerHeight),
          }
        })

      const initialRange = await getPinRange()
      // Rule for few cards: 0.6 * 900 (540px) + hold >= 540px even with 3 cards
      expect(initialRange.scrollSpan).toBeGreaterThanOrEqual(540)

      const inspectCardsState = async () =>
        page.evaluate(() => {
          const cards = Array.from(document.querySelectorAll('#projects .projects-card-item'))
          const stageEl = document.querySelector('#projects .projects-sticky-stage')
          const trackEl = document.querySelector('#projects .projects-card-track')
          const tf = trackEl ? getComputedStyle(trackEl).transform : 'none'
          const tx = tf && tf !== 'none' ? new DOMMatrixReadOnly(tf).m41 : 0
          return {
            stageTop: stageEl ? stageEl.getBoundingClientRect().top : 999,
            translateX: tx,
            cards: cards.map((card) => {
              const r = card.getBoundingClientRect()
              return {
                left: r.left,
                right: r.right,
                top: r.top,
                bottom: r.bottom,
                width: r.width,
                height: r.height,
                badge: card.querySelector('.projects-card-badge')?.textContent?.trim() ?? '',
                title: card.querySelector('.projects-card-title')?.textContent?.trim() ?? '',
              }
            }),
          }
        })

      let xAtStart = 0
      let xAtEnd = 0

      for (const fraction of [0, 0.5, 1]) {
        const range = await getPinRange()
        await page.evaluate(
          (y) => window.scrollTo({ top: y, behavior: 'instant' }),
          range.pinStartY + range.scrollSpan * fraction
        )
        await page.waitForTimeout(750)

        const state = await inspectCardsState()
        // Pinned in viewport during track scroll
        expect(Math.abs(state.stageTop)).toBeLessThanOrEqual(2)
        expect(state.cards).toHaveLength(3)

        // Numbers & titles follow admin sortOrder (01, 02, 03 left to right)
        expect(state.cards.map((c) => c.badge)).toEqual(['01', '02', '03'])
        expect(state.cards.map((c) => c.title)).toEqual([
          'First Sorted Alpha',
          'Second Sorted Beta',
          'Third Sorted Gamma',
        ])

        // Strictly left-to-right with zero bounding box overlap (pairwise intersection check)
        for (let i = 0; i < state.cards.length; i++) {
          for (let j = i + 1; j < state.cards.length; j++) {
            const a = state.cards[i]!
            const b = state.cards[j]!
            const intersects =
              a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top
            expect(intersects).toBe(false)
            expect(a.right).toBeLessThan(b.left)
          }
        }

        // Row vertically centered (with vertical-only zig-zag: cards 0 & 2 shifted up, card 1 down)
        expect(state.cards[0]!.top).toBeLessThan(state.cards[1]!.top)
        expect(state.cards[2]!.top).toBeLessThan(state.cards[1]!.top)
        const midY = (state.cards[0]!.top + state.cards[1]!.bottom) / 2
        expect(Math.abs(midY - 450)).toBeLessThanOrEqual(4)

        if (fraction === 0) {
          xAtStart = state.translateX
          expect(Math.abs(state.translateX)).toBeLessThan(15)
        } else if (fraction === 0.5) {
          expect(state.translateX).toBeLessThan(-100)
        } else if (fraction === 1) {
          xAtEnd = state.translateX
          expect(state.translateX).toBeLessThan(-350)
          expect(state.cards[2]!.right).toBeLessThanOrEqual(1440)
        }
      }

      // Real slide confirmed between 0% and 100%, and spring settles back at 0% on scroll-up
      expect(xAtStart - xAtEnd).toBeGreaterThan(350)
      const startRange = await getPinRange()
      await page.evaluate(
        (y) => window.scrollTo({ top: y, behavior: 'instant' }),
        startRange.pinStartY
      )
      await expect
        .poll(
          () =>
            track.evaluate((el) => {
              const tf = getComputedStyle(el).transform
              return Math.abs(tf && tf !== 'none' ? new DOMMatrixReadOnly(tf).m41 : 0)
            }),
          { timeout: 3000 }
        )
        .toBeLessThan(15)
    } finally {
      await db.delete(projects).where(inArray(projects.id, createdIds))
      await db.delete(media).where(eq(media.id, tempMediaId))
      if (previouslyPublishedIds.length > 0) {
        await db
          .update(projects)
          .set({ status: 'published' })
          .where(inArray(projects.id, previouslyPublishedIds))
      }
      await page.setViewportSize({ width: 1440, height: 900 })
      await triggerProjectsCacheRevalidation(page)
    }

    expect(errors).toEqual([])
  })
})
