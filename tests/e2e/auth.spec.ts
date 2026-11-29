import { test, expect } from '@playwright/test'

test.describe('Auth routes & protection', () => {
  test('redirects unauthenticated /admin requests to /login and renders login/forgot-password pages', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 })
    await page.goto('/admin')
    await expect(page).toHaveURL(/\/login/)
    await expect(page.getByRole('heading', { name: /admin sign in/i })).toBeVisible()

    await page.getByRole('link', { name: /forgot password/i }).click()
    await expect(page).toHaveURL(/\/forgot-password/)
    await expect(page.getByRole('heading', { name: /reset password/i })).toBeVisible()
  })

  test('logs in with valid dev admin credentials and rejects public sign-up', async ({
    page,
    request,
  }) => {
    const health = await request.get('/api/health')
    test.skip(!health.ok(), 'Skipped when database is not configured (e.g. secretless CI)')

    const signUpRes = await request.post('/api/auth/sign-up/email', {
      data: {
        name: 'Test Blocked',
        email: `blocked-${Date.now()}@example.com`,
        password: 'Password123!',
      },
    })
    expect(signUpRes.status()).toBe(403)

    const adminEmail = process.env.ADMIN_EMAIL
    const adminPassword = process.env.ADMIN_PASSWORD
    test.skip(
      !adminEmail || !adminPassword,
      'Skipped when ADMIN_EMAIL/ADMIN_PASSWORD not in Playwright env'
    )

    await page.goto('/login')
    await page.getByLabel('Email').fill(adminEmail!)
    await page.getByLabel('Password').fill(adminPassword!)
    await page.getByRole('button', { name: /sign in/i }).click()

    await expect(page).toHaveURL(/\/admin/)
    await expect(page.getByRole('heading', { name: /dashboard overview/i })).toBeVisible()
  })
})
