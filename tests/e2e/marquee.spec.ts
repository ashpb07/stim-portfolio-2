import { test, expect } from '@playwright/test'

test.describe('Marquee (Our Work in Motion)', () => {
  for (const width of [1440, 360]) {
    test(`loads without CSP errors or horizontal overflow at ${width}px`, async ({
      page,
      request,
    }) => {
      const health = await request.get('/api/health')
      test.skip(!health.ok(), 'Skipped when database is not configured')

      const cspViolations: string[] = []
      const consoleErrors: string[] = []

      page.on('console', (msg) => {
        if (msg.type() === 'error') {
          const text = msg.text()
          if (text.toLowerCase().includes('content security policy')) {
            cspViolations.push(text)
          }
          consoleErrors.push(text)
        }
      })

      await page.setViewportSize({ width, height: 900 })
      await page.goto('/', { waitUntil: 'networkidle' })

      const marquee = page.locator('section[aria-label="Our Work in Motion"]')
      const count = await marquee.count()

      if (count === 0) {
        // Empty state: section is hidden with no gap between Hero and the next section
        const hero = page.locator('main section').first()
        const nextSection = page.locator('main section').nth(1)
        const heroBox = await hero.boundingBox()
        const nextBox = await nextSection.boundingBox()
        expect(heroBox).toBeTruthy()
        expect(nextBox).toBeTruthy()
        if (heroBox && nextBox) {
          expect(Math.abs(nextBox.y - (heroBox.y + heroBox.height))).toBeLessThanOrEqual(2)
        }
      } else {
        await marquee.scrollIntoViewIfNeeded()
        await page.waitForTimeout(1200)

        const tileCheck = await marquee.evaluate((sec) => {
          const imgs = Array.from(sec.querySelectorAll('img.mq-tile')) as HTMLImageElement[]
          const videos = Array.from(sec.querySelectorAll('video.mq-tile')) as HTMLVideoElement[]
          const brokenImgs = imgs.filter((img) => !img.complete || img.naturalWidth === 0).length
          const unreadyVideos = videos.filter((v) => v.readyState < 2).length
          return {
            imgCount: imgs.length,
            videoCount: videos.length,
            brokenImgs,
            unreadyVideos,
          }
        })

        expect(tileCheck.imgCount + tileCheck.videoCount).toBeGreaterThan(0)
        expect(tileCheck.brokenImgs).toBe(0)
        expect(tileCheck.unreadyVideos).toBe(0)
      }

      const hasOverflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth
      )
      expect(hasOverflow).toBe(false)
      expect(cspViolations).toEqual([])
      expect(consoleErrors).toEqual([])
    })
  }
})
