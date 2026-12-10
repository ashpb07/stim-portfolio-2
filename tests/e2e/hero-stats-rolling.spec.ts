import { test, expect } from '@playwright/test'

interface BoxSnapshot {
  x: number
  y: number
  width: number
  height: number
}

function expectBoxStable(
  actual: BoxSnapshot | null | undefined,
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

test.describe('Hero stats rolling-digit numbers', () => {
  test('plays first-view roll at 1440px with <=0.5px stability, avoids scroll replay, replays on desktop hover, and stays silent for SR', async ({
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
    await page.goto('/', { waitUntil: 'domcontentloaded' })

    const first = page.locator('.hero-stat-item').first()
    const second = page.locator('.hero-stat-item').nth(1)
    await first.waitFor({ state: 'attached' })

    const firstValue = first.locator('.hero-stat-value')
    const firstSr = firstValue.locator('.sr-only')
    const firstVisual = firstValue.locator('[aria-hidden="true"]')
    const firstLabel = first.locator('.hero-stat-label')
    const expectedValue = (await firstSr.textContent()) ?? ''
    const expectedLabel = (await firstLabel.textContent()) ?? ''
    expect(expectedValue.length).toBeGreaterThan(0)
    expect(expectedLabel.length).toBeGreaterThan(0)

    // Label renders as plain static text with zero child spans or hidden duplicates
    expect(await firstLabel.evaluate((el) => el.children.length)).toBe(0)

    // No aria-live spam on first-view scroll roll
    expect(await firstSr.getAttribute('aria-live')).toBeNull()

    // At ~250ms after load / first intersection, digit slots are mid-roll and differ from final value
    await page.waitForTimeout(250)
    await firstValue
      .locator('.rolling-number-slot')
      .first()
      .waitFor({ state: 'attached', timeout: 1500 })
    const midRevealText = await firstVisual.textContent()
    expect(midRevealText).not.toBe(expectedValue)
    await expect(firstSr).toHaveText(expectedValue)

    // At ~1500ms, initial roll has completely settled onto real value with 0 active reel slots
    await page.waitForTimeout(1300)
    expect(await firstVisual.textContent()).toBe(expectedValue)
    expect(await firstValue.locator('.rolling-number-slot').count()).toBe(0)

    // Measure settled resting boxes and label resting color
    const baseFirstBox = (await first.boundingBox()) as BoxSnapshot
    const baseSecondBox = (await second.boundingBox()) as BoxSnapshot
    const baseValBox = (await firstValue.boundingBox()) as BoxSnapshot
    const baseLabelBox = (await firstLabel.boundingBox()) as BoxSnapshot
    const baseLabelColor = await firstLabel.evaluate((el) => getComputedStyle(el).color)

    // Scroll away to footer and back: must NOT replay number roll
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight))
    await page.waitForTimeout(150)
    await page.evaluate(() => window.scrollTo(0, 0))
    await page.waitForTimeout(180)
    expect(await firstVisual.textContent()).toBe(expectedValue)
    expect(await firstValue.locator('.rolling-number-slot').count()).toBe(0)

    // Hovering directly on the label does NOT change label text, color, or bounding box,
    // while keeping the number's desktop hover-replay working with <=0.5px box stability
    const lx = baseLabelBox.x + baseLabelBox.width / 2
    const ly = baseLabelBox.y + baseLabelBox.height / 2
    await page.mouse.move(10, 400)
    await page.mouse.move(lx, ly)
    await page.waitForTimeout(220)

    expect(await firstLabel.textContent()).toBe(expectedLabel)
    expect(await firstLabel.evaluate((el) => getComputedStyle(el).color)).toBe(baseLabelColor)
    expectBoxStable(await firstLabel.boundingBox(), baseLabelBox, 0.1)

    expect(await firstValue.locator('.rolling-number-slot').count()).toBeGreaterThan(0)
    expect(await firstVisual.textContent()).not.toBe(expectedValue)
    await expect(firstSr).toHaveText(expectedValue)

    expectBoxStable(await first.boundingBox(), baseFirstBox)
    expectBoxStable(await second.boundingBox(), baseSecondBox)
    expectBoxStable(await firstValue.boundingBox(), baseValBox)

    await page.waitForTimeout(1100)
    expect(await firstVisual.textContent()).toBe(expectedValue)
    expect(await firstValue.locator('.rolling-number-slot').count()).toBe(0)
    expect(await firstLabel.textContent()).toBe(expectedLabel)
    expect(await firstLabel.evaluate((el) => getComputedStyle(el).color)).toBe(baseLabelColor)
    expectBoxStable(await firstValue.boundingBox(), baseValBox)
    expectBoxStable(await firstLabel.boundingBox(), baseLabelBox, 0.1)

    expect(errors).toEqual([])
  })

  test('plays once on first scroll into view at 360px, ignores touch pointer replay, and keeps zero overflow', async ({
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
    await page.evaluate(() => document.fonts.ready)

    const first = page.locator('.hero-stat-item').first()
    const firstValue = first.locator('.hero-stat-value')
    const firstVisual = firstValue.locator('[aria-hidden="true"]')
    const firstSr = firstValue.locator('.sr-only')
    const expectedValue = (await firstSr.textContent()) ?? ''

    // Stats begin below 440px viewport before scrolling
    const startTop = await first.evaluate((el) => el.getBoundingClientRect().top)
    expect(startTop).toBeGreaterThanOrEqual(440)

    await first.scrollIntoViewIfNeeded()
    await page.waitForTimeout(250)
    expect(await firstValue.locator('.rolling-number-slot').count()).toBeGreaterThan(0)
    expect(await firstVisual.textContent()).not.toBe(expectedValue)
    await expect(firstSr).toHaveText(expectedValue)

    await page.waitForTimeout(1300)
    expect(await firstVisual.textContent()).toBe(expectedValue)
    expect(await firstValue.locator('.rolling-number-slot').count()).toBe(0)

    // Scroll away & back + tap on touch: must NOT replay number roll
    await page.evaluate(() => window.scrollTo(0, 0))
    await page.waitForTimeout(120)
    await first.scrollIntoViewIfNeeded()
    await page.waitForTimeout(120)
    expect(await firstVisual.textContent()).toBe(expectedValue)
    expect(await firstValue.locator('.rolling-number-slot').count()).toBe(0)

    await page.setViewportSize({ width: 360, height: 800 })
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth
    )
    expect(overflow).toBe(false)
    expect(errors).toEqual([])
    await context.close()
  })

  test('renders static numbers immediately under prefers-reduced-motion: reduce', async ({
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

    await page.goto('/', { waitUntil: 'domcontentloaded' })
    const first = page.locator('.hero-stat-item').first()
    await first.waitFor({ state: 'attached' })
    const firstValue = first.locator('.hero-stat-value')
    const expectedValue = (await firstValue.locator('.sr-only').textContent()) ?? ''

    await page.waitForTimeout(180)
    expect(await firstValue.locator('.rolling-number-slot').count()).toBe(0)
    expect(await firstValue.locator('[aria-hidden="true"]').textContent()).toBe(expectedValue)

    const box = (await first.boundingBox()) as BoxSnapshot
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
    await page.waitForTimeout(180)
    expect(await firstValue.locator('.rolling-number-slot').count()).toBe(0)
    expect(errors).toEqual([])

    await context.close()
  })
})
