import { test, expect } from '@playwright/test'
import { and, eq } from 'drizzle-orm'
import { auditLogs, db, media, projectMedia, projects, siteSettings } from '../../src/db'

test.describe.configure({ mode: 'serial' })

test.describe('Section visibility toggle (Projects off / on)', () => {
  test('toggles Projects section off and on while keeping Products we offer collage intact at 1440px and 360px', async ({
    page,
    request,
  }) => {
    test.setTimeout(120_000)
    const health = await request.get('/api/health')
    test.skip(!health.ok(), 'Skipped when database is not configured')

    const adminEmail = process.env.ADMIN_EMAIL
    const adminPassword = process.env.ADMIN_PASSWORD
    test.skip(!adminEmail || !adminPassword, 'Skipped without ADMIN_EMAIL/ADMIN_PASSWORD')

    const ts = Date.now()
    const testSlug = `test-section-vis-${ts}`
    let tempMediaId: string | null = null
    let tempProjectId: string | null = null
    let originalVisibility: Record<string, boolean> = {}

    const consoleErrors: string[] = []
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text())
    })

    const settingsRows = await db
      .select({ sectionVisibility: siteSettings.sectionVisibility })
      .from(siteSettings)
      .where(eq(siteSettings.id, 1))
      .limit(1)
    originalVisibility = (settingsRows[0]?.sectionVisibility ?? {}) as Record<string, boolean>

    try {
      // Seed a test-prefixed media item & published collage-flagged project
      const [insertedMedia] = await db
        .insert(media)
        .values({
          publicId: `stim-test/test-section-vis-${ts}`,
          url: '/brand/generated/og-image.png',
          secureUrl: '/brand/generated/og-image.png',
          resourceType: 'image',
          format: 'png',
          bytes: 15000,
          width: 1200,
          height: 630,
          altText: 'test-collage-cover',
          folder: 'stim-test',
        })
        .returning({ id: media.id })
      tempMediaId = insertedMedia!.id

      const [insertedProject] = await db
        .insert(projects)
        .values({
          slug: testSlug,
          numberLabel: '99',
          category: 'Test Category',
          title: `test-project-${ts}`,
          summary: 'Temporary test project for section visibility E2E.',
          status: 'published',
          sortOrder: 999,
        })
        .returning({ id: projects.id })
      tempProjectId = insertedProject!.id

      await db.insert(projectMedia).values({
        projectId: tempProjectId,
        mediaId: tempMediaId,
        slot: 'c2',
        altText: 'test-collage-cover',
        sortOrder: 0,
        showInProductsCollage: true,
        productsSortOrder: 0,
      })

      // Ensure Projects starts ON
      await db
        .update(siteSettings)
        .set({ sectionVisibility: { ...originalVisibility, projects: true } })
        .where(eq(siteSettings.id, 1))

      // Login as admin and trigger revalidation via Settings switch
      await page.goto('/login')
      await page.getByLabel('Email').fill(adminEmail!)
      await page.getByLabel('Password').fill(adminPassword!)
      await page.getByRole('button', { name: 'Sign In' }).click()
      await page.waitForURL('**/admin**')

      // Re-save a project or toggle in settings to bust unstable_cache cleanly
      await page.goto('/admin/projects')
      await page
        .locator('.glass-dark', { hasText: `test-project-${ts}` })
        .getByRole('button', { name: /^Edit$/ })
        .click()
      await page.getByRole('button', { name: /^Save Project$/ }).click()
      await expect(page.getByText('Project saved.')).toBeVisible()

      // 1. Verify ON state on public home page (1440px)
      await page.setViewportSize({ width: 1440, height: 900 })
      await page.goto('/')
      await expect(page.locator('#projects')).toBeVisible()
      await expect(page.locator('#products')).toBeVisible()
      await expect(page.locator(`#products a[href="/projects/${testSlug}"]`).first()).toBeVisible()

      const onIndexRes = await request.get('/projects')
      expect(onIndexRes.status()).toBe(200)
      const onSlugRes = await request.get(`/projects/${testSlug}`)
      expect(onSlugRes.status()).toBe(200)

      // Check Menu & Footer have Projects link when ON
      await page.getByRole('button', { name: /open navigation menu/i }).click()
      await expect(page.getByRole('dialog').locator('a[href="#projects"]')).toBeVisible()
      await page
        .getByRole('dialog')
        .getByRole('button', { name: /close navigation menu/i })
        .click()
      await expect(page.locator('footer a[href="#projects"]')).toBeVisible()

      // 2. Turn Projects OFF in /admin/settings with confirmation
      await page.goto('/admin/settings')
      const switchBtn = page.getByTestId('section-switch-projects')
      await expect(switchBtn).toHaveAttribute('aria-checked', 'true')
      await switchBtn.click()
      await expect(
        page.getByRole('dialog', { name: /Confirm hiding Projects section/i })
      ).toBeVisible()
      await page.getByTestId('confirm-hide-section-btn').click()
      await expect(page.getByTestId('section-visibility-toast')).toContainText(
        'Projects section is now hidden on the website.'
      )
      await expect(switchBtn).toHaveAttribute('aria-checked', 'false')

      // Verify persistent notice in /admin/projects
      await page.goto('/admin/projects')
      const notice = page.getByTestId('projects-hidden-notice')
      await expect(notice).toBeVisible()
      await expect(notice).toContainText(
        'The Projects section is hidden on the website. Collage projects still appear in Products we offer.'
      )
      await expect(notice.locator('a[href="/admin/settings#sections"]')).toBeVisible()

      // 3. Verify OFF state on public site at 1440px and 360px
      for (const vp of [
        { width: 1440, height: 900 },
        { width: 360, height: 800 },
      ]) {
        await page.setViewportSize(vp)
        await page.goto('/')

        await expect(page.locator('#projects')).toHaveCount(0)
        await expect(page.locator('.projects-track')).toHaveCount(0)
        await expect(page.getByText('All Case Studies')).toHaveCount(0)

        // Menu overlay has no #projects
        await page.getByRole('button', { name: /open navigation menu/i }).click()
        await expect(page.getByRole('dialog').locator('a[href="#projects"]')).toHaveCount(0)
        await page
          .getByRole('dialog')
          .getByRole('button', { name: /close navigation menu/i })
          .click()

        // Footer has no #projects
        await expect(page.locator('footer a[href="#projects"]')).toHaveCount(0)

        // Products we offer is visible, non-links, visible images loaded
        const products = page.locator('#products')
        await expect(products).toBeVisible()
        await expect(products.locator('a[href^="/projects"]')).toHaveCount(0)
        await products.scrollIntoViewIfNeeded()

        await expect
          .poll(async () => {
            const imgs = await products.evaluate((el) =>
              Array.from(el.querySelectorAll('img'))
                .filter((img) => img.getBoundingClientRect().width > 0)
                .map((img) => ({
                  complete: img.complete,
                  naturalWidth: img.naturalWidth,
                }))
            )
            return imgs.length > 0 && imgs.every((i) => i.complete && i.naturalWidth > 0)
          })
          .toBe(true)

        // No horizontal overflow
        const overflow = await page.evaluate(
          () => document.documentElement.scrollWidth - window.innerWidth
        )
        expect(overflow).toBeLessThanOrEqual(0)

        // Boundary check: section immediately after #products has zero gap
        const boundaryGap = await page.evaluate(() => {
          const prod = document.getElementById('products')
          if (!prod || !prod.nextElementSibling) return 0
          const a = prod.getBoundingClientRect()
          const b = prod.nextElementSibling.getBoundingClientRect()
          return Math.abs(b.top - a.bottom)
        })
        expect(boundaryGap).toBeLessThanOrEqual(2)
      }

      // Desktop 1440px: verify #products still pins and releases cleanly
      await page.setViewportSize({ width: 1440, height: 900 })
      await page.goto('/')
      const trackMetrics = await page.evaluate(() => {
        const el = document.getElementById('products')
        if (!el) return null
        const rect = el.getBoundingClientRect()
        return { top: rect.top + window.scrollY, height: rect.height }
      })
      expect(trackMetrics).not.toBeNull()
      if (trackMetrics && trackMetrics.height > 1200) {
        await page.evaluate((y) => window.scrollTo(0, y), trackMetrics.top + 300)
        await page.waitForTimeout(150)
        const stageTopPinned = await page
          .locator('#products .products-sticky-stage')
          .evaluate((el) => Math.round(el.getBoundingClientRect().top))
        expect(Math.abs(stageTopPinned)).toBeLessThanOrEqual(2)

        await page.evaluate(
          (y) => window.scrollTo(0, y),
          trackMetrics.top + trackMetrics.height + 100
        )
        await page.waitForTimeout(150)
        const stageBottomReleased = await page
          .locator('#products .products-sticky-stage')
          .evaluate((el) => el.getBoundingClientRect().bottom)
        expect(stageBottomReleased).toBeLessThanOrEqual(0)
      }

      // /projects returns 404 and /projects/[slug] renders the normal 404 page with noindex; sitemap excludes project URLs
      const offIndexRes = await request.get('/projects')
      expect(offIndexRes.status()).toBe(404)
      const offSlugRes = await request.get(`/projects/${testSlug}`)
      const offSlugBody = await offSlugRes.text()
      expect(offSlugBody).toContain('Page Not Found')
      expect(offSlugBody).not.toContain(`test-project-${ts}`)
      expect(offSlugBody).toContain('noindex')
      const sitemapRes = await request.get('/sitemap.xml')
      expect(sitemapRes.status()).toBe(200)
      const sitemapBody = await sitemapRes.text()
      expect(sitemapBody).not.toContain('/projects')

      // 4. Turn Projects back ON in /admin/settings and verify restored
      await page.goto('/admin/settings')
      await page.getByTestId('section-switch-projects').click()
      await expect(page.getByTestId('section-visibility-toast')).toContainText(
        'Projects section is now visible on the website.'
      )
      await page.goto('/')
      await expect(page.locator('#projects')).toBeVisible()

      expect(consoleErrors).toEqual([])
    } finally {
      // Restore original sectionVisibility and clean up test records
      await db
        .update(siteSettings)
        .set({ sectionVisibility: originalVisibility })
        .where(eq(siteSettings.id, 1))
      if (tempProjectId) {
        await db.delete(projectMedia).where(eq(projectMedia.projectId, tempProjectId))
        await db.delete(projects).where(eq(projects.id, tempProjectId))
        await db.delete(auditLogs).where(eq(auditLogs.entityId, tempProjectId))
      }
      if (tempMediaId) {
        await db.delete(media).where(eq(media.id, tempMediaId))
      }
      await db
        .delete(auditLogs)
        .where(and(eq(auditLogs.action, 'section.visibility_changed'), eq(auditLogs.entityId, '1')))
    }
  })
})
