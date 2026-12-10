import { test, expect } from '@playwright/test'

test.describe('Admin dashboard navigation & responsiveness', () => {
  test('renders admin overview, projects, content, media, settings, users, and audit without overflow', async ({
    page,
    request,
  }) => {
    const health = await request.get('/api/health')
    test.skip(!health.ok(), 'Skipped when database is not configured (e.g. secretless CI)')

    const adminEmail = process.env.ADMIN_EMAIL
    const adminPassword = process.env.ADMIN_PASSWORD
    test.skip(!adminEmail || !adminPassword, 'Skipped without ADMIN_EMAIL/ADMIN_PASSWORD')

    await page.setViewportSize({ width: 1280, height: 800 })
    await page.goto('/login')
    await page.getByLabel('Email').fill(adminEmail!)
    await page.getByLabel('Password').fill(adminPassword!)
    await page.getByRole('button', { name: /sign in/i }).click()
    await expect(page).toHaveURL(/\/admin/)

    const routes = [
      { path: '/admin', heading: /dashboard overview/i },
      { path: '/admin/projects', heading: /projects & case studies/i },
      { path: '/admin/content', heading: /content cms/i },
      { path: '/admin/process', heading: /project timeline/i },
      { path: '/admin/media', heading: /media library/i },
      { path: '/admin/leads', heading: /lead inbox/i },
      { path: '/admin/settings', heading: /site settings/i },
      { path: '/admin/users', heading: /users & invitations/i },
      { path: '/admin/audit', heading: /audit log/i },
    ]

    for (const r of routes) {
      await page.goto(r.path)
      await expect(page.getByRole('heading', { name: r.heading })).toBeVisible()
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > document.documentElement.clientWidth
      )
      expect(overflow).toBe(false)
    }

    // Verify Settings shows persistent resend.dev / free-mail warning and Send test email button
    await page.goto('/admin/settings')
    await expect(page.getByTestId('email-domain-warning')).toContainText(
      'Email only reaches your own address until a domain is verified in Resend'
    )
    await expect(page.getByRole('button', { name: /send test email/i })).toBeVisible()

    // Verify Users & Invitations refuses localhost invite URLs in production and displays delivery status
    await page.goto('/admin/users')
    await page.getByLabel('Email Address').fill('e2e-localhost-guard@example.com')
    await page.getByRole('button', { name: /send invitation/i }).click()
    await expect(
      page.getByRole('alert').filter({ hasText: /Cannot create invitation/i })
    ).toContainText(/localhost|127\.0\.0\.1/i)

    // Verify desktop sidebar collapse/expand toggle
    const collapseBtn = page.getByRole('button', { name: /collapse sidebar/i })
    await expect(collapseBtn).toBeVisible()
    await collapseBtn.click()
    await expect(page.getByRole('button', { name: /expand sidebar/i })).toBeVisible()

    // Mobile 360px check on /admin
    await page.setViewportSize({ width: 360, height: 800 })
    await page.goto('/admin')
    await expect(page.getByRole('button', { name: /open admin menu/i })).toBeVisible()
    const mobileOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth
    )
    expect(mobileOverflow).toBe(false)
  })
})
