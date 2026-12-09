import { test, expect, type Page } from '@playwright/test'

interface BoxSnapshot {
  x: number
  y: number
  width: number
  height: number
}

async function waitForHeroSettled(page: Page) {
  await page.evaluate(() => document.fonts.ready)
  await page.waitForTimeout(1600)
}

function expectBoxStable(
  actual: BoxSnapshot | undefined | null,
  baseline: BoxSnapshot,
  tolerance = 0.5
) {
  expect(actual).toBeTruthy()
  if (!actual) return
  expect(Math.abs(actual.x - baseline.x)).toBeLessThanOrEqual(tolerance)
  expect(Math.abs(actual.y - baseline.y)).toBeLessThanOrEqual(tolerance)
  expect(Math.abs(actual.width - baseline.width)).toBeLessThanOrEqual(tolerance)
  expect(Math.abs(actual.height - baseline.height)).toBeLessThanOrEqual(tolerance)
}

interface StatBoxes {
  first: BoxSnapshot
  second: BoxSnapshot
  value: BoxSnapshot
  label: BoxSnapshot
}

async function readStatBoxes(
  first: ReturnType<Page['locator']>,
  second: ReturnType<Page['locator']>
): Promise<StatBoxes> {
  const [bFirst, bSecond, bVal, bLab] = await Promise.all([
    first.boundingBox(),
    second.boundingBox(),
    first.locator('.hero-stat-value').boundingBox(),
    first.locator('.hero-stat-label').boundingBox(),
  ])
  expect(bFirst).not.toBeNull()
  expect(bSecond).not.toBeNull()
  expect(bVal).not.toBeNull()
  expect(bLab).not.toBeNull()
  return {
    first: bFirst as BoxSnapshot,
    second: bSecond as BoxSnapshot,
    value: bVal as BoxSnapshot,
    label: bLab as BoxSnapshot,
  }
}

test.describe('Hero stats text scramble effect', () => {
  test('scrambles on desktop hover without layout shift, brightens label, and ignores mid-play re-entry', async ({
    page,
    request,
  }) => {
    const health = await request.get('/api/health')
    test.skip(!health.ok(), 'Skipped when database is not configured')

    const errors: string[] = []
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text())
    })

    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto('/', { waitUntil: 'networkidle' })
    await waitForHeroSettled(page)

    const items = page.locator('.hero-stat-item')
    const count = await items.count()
    expect(count).toBeGreaterThanOrEqual(3)

    const first = items.nth(0)
    const second = items.nth(1)
    const firstValueVisual = first.locator('.hero-stat-value [aria-hidden="true"]')
    const firstLabelVisual = first.locator('.hero-stat-label [aria-hidden="true"]')
    const firstValueSr = first.locator('.hero-stat-value .sr-only')
    const firstLabelSr = first.locator('.hero-stat-label .sr-only')
    const firstLabel = first.locator('.hero-stat-label')

    const expectedValue = (await firstValueSr.textContent()) ?? ''
    const expectedLabel = (await firstLabelSr.textContent()) ?? ''
    expect(expectedValue.length).toBeGreaterThan(0)
    expect(expectedLabel.length).toBeGreaterThan(0)

    const cursor = await first.evaluate((el) => getComputedStyle(el).cursor)
    expect(cursor).not.toBe('pointer')

    const initialLabelColor = await firstLabel.evaluate((el) => getComputedStyle(el).color)

    const baseBoxes = await readStatBoxes(first, second)

    // Trigger hover with real pointer movement onto the first stat
    const centerX = baseBoxes.first.x + baseBoxes.first.width / 2
    const centerY = baseBoxes.first.y + baseBoxes.first.height / 2
    await page.mouse.move(10, 400)
    await page.mouse.move(centerX, centerY)

    // At ~150 ms: value and label should differ from final text, sr-only invariant, boxes stable
    await page.waitForTimeout(150)
    const midValue150 = await firstValueVisual.textContent()
    const midLabel150 = await firstLabelVisual.textContent()
    expect(midValue150 !== expectedValue || midLabel150 !== expectedLabel).toBe(true)
    await expect(firstValueSr).toHaveText(expectedValue)
    await expect(firstLabelSr).toHaveText(expectedLabel)

    const boxes150 = await readStatBoxes(first, second)
    expectBoxStable(boxes150.first, baseBoxes.first)
    expectBoxStable(boxes150.second, baseBoxes.second)
    expectBoxStable(boxes150.value, baseBoxes.value)
    expectBoxStable(boxes150.label, baseBoxes.label)

    // Leave and quickly re-enter while playing: must not restart/extend past original resolve window
    await page.mouse.move(10, 400)
    await page.waitForTimeout(150) // ~300ms since first enter
    const boxes300 = await readStatBoxes(first, second)
    expectBoxStable(boxes300.first, baseBoxes.first)
    expectBoxStable(boxes300.second, baseBoxes.second)
    expectBoxStable(boxes300.value, baseBoxes.value)
    expectBoxStable(boxes300.label, baseBoxes.label)

    // Re-enter at ~310ms; if restarted cleanly, a 800ms+120ms scramble would still run at t=1100ms
    await page.mouse.move(centerX, centerY)
    await page.waitForTimeout(300) // ~610ms elapsed; hovered label has brightened
    const hoveredLabelColor = await firstLabel.evaluate((el) => getComputedStyle(el).color)
    expect(hoveredLabelColor).not.toBe(initialLabelColor)

    // At ~1200ms after first enter: resolved completely even despite re-entry at ~310ms
    await page.waitForTimeout(590)
    expect(await firstValueVisual.textContent()).toBe(expectedValue)
    expect(await firstLabelVisual.textContent()).toBe(expectedLabel)
    await expect(firstValueSr).toHaveText(expectedValue)
    await expect(firstLabelSr).toHaveText(expectedLabel)

    const boxes1200 = await readStatBoxes(first, second)
    expectBoxStable(boxes1200.first, baseBoxes.first)
    expectBoxStable(boxes1200.second, baseBoxes.second)
    expectBoxStable(boxes1200.value, baseBoxes.value)
    expectBoxStable(boxes1200.label, baseBoxes.label)

    // Move cursor off and verify label returns to muted color
    await page.mouse.move(10, 400)
    await page.waitForTimeout(350)
    const afterLeaveColor = await firstLabel.evaluate((el) => getComputedStyle(el).color)
    expect(afterLeaveColor).toBe(initialLabelColor)

    expect(errors).toEqual([])
  })

  test('disables scramble and brightening under prefers-reduced-motion: reduce', async ({
    browser,
    request,
  }) => {
    const health = await request.get('/api/health')
    test.skip(!health.ok(), 'Skipped when database is not configured')

    const context = await browser.newContext({
      viewport: { width: 1440, height: 900 },
      reducedMotion: 'reduce',
    })
    const page = await context.newPage()
    const errors: string[] = []
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text())
    })

    await page.goto('/', { waitUntil: 'networkidle' })
    await page.evaluate(() => document.fonts.ready)

    const first = page.locator('.hero-stat-item').first()
    const valueVisual = first.locator('.hero-stat-value [aria-hidden="true"]')
    const labelVisual = first.locator('.hero-stat-label [aria-hidden="true"]')
    const label = first.locator('.hero-stat-label')
    const expectedValue = (await first.locator('.hero-stat-value .sr-only').textContent()) ?? ''
    const expectedLabel = (await first.locator('.hero-stat-label .sr-only').textContent()) ?? ''
    const initialColor = await label.evaluate((el) => getComputedStyle(el).color)

    const box = (await first.boundingBox()) as BoxSnapshot
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
    await page.waitForTimeout(150)

    expect(await valueVisual.textContent()).toBe(expectedValue)
    expect(await labelVisual.textContent()).toBe(expectedLabel)
    expect(await label.evaluate((el) => getComputedStyle(el).color)).toBe(initialColor)
    expect(errors).toEqual([])

    await context.close()
  })

  test('plays once on first scroll into view on touch devices (hover: none) and avoids 360px overflow', async ({
    browser,
    request,
  }) => {
    const health = await request.get('/api/health')
    test.skip(!health.ok(), 'Skipped when database is not configured')

    const context = await browser.newContext({
      viewport: { width: 360, height: 440 },
      hasTouch: true,
      isMobile: true,
    })
    const page = await context.newPage()
    const errors: string[] = []
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text())
    })

    await page.goto('/', { waitUntil: 'networkidle' })
    await waitForHeroSettled(page)

    const first = page.locator('.hero-stat-item').first()
    const expectedValue = (await first.locator('.hero-stat-value .sr-only').textContent()) ?? ''
    const expectedLabel = (await first.locator('.hero-stat-label .sr-only').textContent()) ?? ''
    const valueVisual = first.locator('.hero-stat-value [aria-hidden="true"]')
    const labelVisual = first.locator('.hero-stat-label [aria-hidden="true"]')

    // Wait for viewport layout at 360px and verify zero horizontal overflow
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth
    )
    expect(overflow).toBe(false)

    // Stats start below the 440px fold before scrolling
    const initialRectTop = await first.evaluate((el) => el.getBoundingClientRect().top)
    expect(initialRectTop).toBeGreaterThanOrEqual(440)

    await first.scrollIntoViewIfNeeded()
    await page.waitForTimeout(160)
    const midVal = await valueVisual.textContent()
    const midLabel = await labelVisual.textContent()
    expect(midVal !== expectedValue || midLabel !== expectedLabel).toBe(true)

    await page.waitForTimeout(1200)
    expect(await valueVisual.textContent()).toBe(expectedValue)
    expect(await labelVisual.textContent()).toBe(expectedLabel)

    // Scroll away and back a second time: must NOT replay scramble
    await page.evaluate(() => window.scrollTo(0, 0))
    await page.waitForTimeout(100)
    await first.scrollIntoViewIfNeeded()
    await page.waitForTimeout(120)
    expect(await valueVisual.textContent()).toBe(expectedValue)
    expect(await labelVisual.textContent()).toBe(expectedLabel)

    await page.setViewportSize({ width: 360, height: 800 })
    const overflow800 = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth
    )
    expect(overflow800).toBe(false)
    expect(errors).toEqual([])

    await context.close()
  })
})
