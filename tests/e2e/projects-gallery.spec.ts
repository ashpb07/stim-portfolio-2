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

      // Closing block checks: dim/outline base, z-order above ghost, opposing lines & light sweep
      const closingMetrics = await page.evaluate(() => {
        const block = document.querySelector('#projects .projects-closing-block')
        const ghost = document.querySelector('#projects .projects-closing-ghost')
        const baseUse = document.querySelector('#projects .projects-closing-line-base use')
        const linksWrap = document.querySelector('#projects .projects-closing-links')
        const links = Array.from(document.querySelectorAll('#projects .projects-closing-link'))
        const blockCs = block ? getComputedStyle(block) : null
        const ghostCs = ghost ? getComputedStyle(ghost) : null
        const linksCs = linksWrap ? getComputedStyle(linksWrap) : null
        return {
          blockHeight: block ? block.getBoundingClientRect().height : 0,
          baseFill: baseUse?.getAttribute('fill') ?? '',
          baseStroke: baseUse?.getAttribute('stroke') ?? '',
          ghostZ: Number(ghostCs?.zIndex === 'auto' ? 0 : ghostCs?.zIndex),
          linksZ: Number(linksCs?.zIndex === 'auto' ? 0 : linksCs?.zIndex),
          blockZ: Number(blockCs?.zIndex === 'auto' ? 0 : blockCs?.zIndex),
          leftLinkRect: links[0]?.getBoundingClientRect() ?? null,
          rightLinkRect: links[1]?.getBoundingClientRect() ?? null,
        }
      })

      expect(closingMetrics.blockHeight).toBeLessThanOrEqual(900 * 0.9)
      expect(closingMetrics.baseFill).toContain('0.10')
      expect(closingMetrics.baseStroke).toContain('0.22')
      expect(closingMetrics.linksZ).toBeGreaterThan(closingMetrics.ghostZ)
      expect(closingMetrics.leftLinkRect).not.toBeNull()
      expect(closingMetrics.rightLinkRect).not.toBeNull()
      if (closingMetrics.leftLinkRect && closingMetrics.rightLinkRect) {
        expect(closingMetrics.leftLinkRect.x).toBeLessThan(closingMetrics.rightLinkRect.x)
      }

      // Scroll through closing block (0% -> 50% -> 100% -> back to 0%) and verify opposing line X, sweep progress & reverse
      const closingRange = await page.evaluate(() => {
        const block = document.querySelector('#projects .projects-closing-block')
        if (!block) return { startY: 0, endY: 0 }
        const r = block.getBoundingClientRect()
        const absTop = r.top + window.scrollY
        return {
          startY: Math.max(0, absTop - window.innerHeight + 60),
          endY: absTop + r.height - window.innerHeight * 0.05,
        }
      })
      const readLineTransforms = () =>
        closingBlock.evaluate((blockEl) => {
          const lines = Array.from(blockEl.querySelectorAll('.projects-closing-line-motion'))
          const sweeps = Array.from(blockEl.querySelectorAll('.projects-closing-sweep-layer'))
          const parseTx = (el: Element | undefined) => {
            if (!el) return { x: 0, y: 0 }
            const tf = getComputedStyle(el).transform
            if (!tf || tf === 'none') return { x: 0, y: 0 }
            const m = new DOMMatrixReadOnly(tf)
            return { x: m.m41, y: m.m42 }
          }
          return {
            lines: lines.map((l) => parseTx(l)),
            sweeps: sweeps.map((s) => parseTx(s)),
          }
        })

      await page.evaluate(
        (y) => window.scrollTo({ top: y, behavior: 'instant' }),
        closingRange.startY
      )
      await page.waitForTimeout(750)
      const state0 = await readLineTransforms()

      await page.evaluate(
        (y) => window.scrollTo({ top: y, behavior: 'instant' }),
        (closingRange.startY + closingRange.endY) * 0.5
      )
      await page.waitForTimeout(750)
      const state50 = await readLineTransforms()

      await page.evaluate(
        (y) => window.scrollTo({ top: y, behavior: 'instant' }),
        closingRange.endY
      )
      await page.waitForTimeout(750)
      const state100 = await readLineTransforms()

      // Opposing horizontal motion: line 0 & 2 move right->left, line 1 moves left->right
      expect(state0.lines[0]!.x).toBeGreaterThan(state50.lines[0]!.x + 40)
      expect(state50.lines[0]!.x).toBeGreaterThan(state100.lines[0]!.x + 40)
      expect(state0.lines[1]!.x).toBeLessThan(state50.lines[1]!.x - 40)
      expect(state50.lines[1]!.x).toBeLessThan(state100.lines[1]!.x - 40)
      expect(state0.lines[2]!.x).toBeGreaterThan(state50.lines[2]!.x + 40)

      // Sweep moves from negative X toward 0px (fully lit)
      expect(state0.sweeps[0]!.x).toBeLessThan(-100)
      expect(Math.abs(state100.sweeps[0]!.x)).toBeLessThan(25)
      expect(Math.abs(state100.sweeps[2]!.x)).toBeLessThan(35)

      // Reverse scroll restores initial opposing offsets
      await page.evaluate(
        (y) => window.scrollTo({ top: y, behavior: 'instant' }),
        closingRange.startY
      )
      await page.waitForTimeout(750)
      const stateReverse = await readLineTransforms()
      expect(stateReverse.lines[0]!.x).toBeGreaterThan(state50.lines[0]!.x + 30)

      // Keyboard reachability for closing links
      const closingCaseStudyLink = closingBlock.getByRole('link', { name: /All Case Studies/i })
      const closingStartLink = closingBlock.getByRole('link', { name: /Start a Project/i })
      await closingCaseStudyLink.focus()
      await expect(closingCaseStudyLink).toBeFocused()
      await closingStartLink.focus()
      await expect(closingStartLink).toBeFocused()

      // Verify closing block does not overlap next section (#pricing or below)
      const noNextOverlap = await page.evaluate(() => {
        const sec = document.getElementById('projects')
        const next = sec?.nextElementSibling
        if (!sec || !next) return true
        return sec.getBoundingClientRect().bottom <= next.getBoundingClientRect().top + 2
      })
      expect(noNextOverlap).toBe(true)

      // Gap between bottom of cards at 100% and closing block is <= 12vh (compact)
      await page.evaluate(
        (y) => window.scrollTo({ top: y, behavior: 'instant' }),
        containerBox.y + scrollSpan
      )
      await page.waitForTimeout(500)
      const gapCardsToClosing = await page.evaluate(() => {
        const cards = Array.from(document.querySelectorAll('#projects .projects-card-item'))
        const maxCardBottom = Math.max(...cards.map((c) => c.getBoundingClientRect().bottom))
        const cb = document.querySelector('#projects .projects-closing-block')
        if (!cb) return 999
        return cb.getBoundingClientRect().top - maxCardBottom
      })
      expect(gapCardsToClosing).toBeGreaterThanOrEqual(0)
      expect(gapCardsToClosing).toBeLessThanOrEqual(900 * 0.12)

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

      // Mobile closing links stay side-by-side (left and right) without wrapping
      const mobileClosingLinkRects = await mobileSection
        .locator('.projects-closing-link')
        .evaluateAll((els) => els.map((e) => e.getBoundingClientRect()))
      expect(mobileClosingLinkRects).toHaveLength(2)
      expect(mobileClosingLinkRects[0]!.x).toBeLessThan(mobileClosingLinkRects[1]!.x)
      expect(
        Math.abs(mobileClosingLinkRects[0]!.y - mobileClosingLinkRects[1]!.y)
      ).toBeLessThanOrEqual(4)

      // 3. Reduced motion: no pin and no slide, native scroll-snap strip, static lit gradient text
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
      await expect(reducedSection.locator('.projects-closing-lit-static')).toHaveCount(3)
      await expect(reducedSection.locator('.projects-closing-sweep-layer')).toHaveCount(0)
      const reducedLineTf = await reducedSection
        .locator('.projects-closing-line-motion')
        .first()
        .evaluate((el) => getComputedStyle(el).transform)
      expect(reducedLineTf).toBe('none')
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
