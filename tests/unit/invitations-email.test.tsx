import { afterEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { resolveInviteSiteUrl } from '@/lib/auth/invitations'
import {
  extractEmailDomain,
  getSenderEmailDiagnostics,
  isRestrictedSenderDomain,
  sanitizeEmailError,
} from '@/lib/email/resend'

const mockInviteUserAction = vi.fn()
const mockResendInvitationAction = vi.fn()
const mockRevokeInvitationAction = vi.fn()
const mockSendTestEmailAction = vi.fn()
const mockRefresh = vi.fn()

vi.mock('next/navigation', () => ({
  useRouter: () => ({ refresh: mockRefresh }),
}))

vi.mock('@/app/admin/actions/users', () => ({
  inviteUserAction: (...args: unknown[]) => mockInviteUserAction(...args),
  resendInvitationAction: (...args: unknown[]) => mockResendInvitationAction(...args),
  revokeInvitationAction: (...args: unknown[]) => mockRevokeInvitationAction(...args),
  updateUserRoleAction: vi.fn(),
  toggleUserDisabledAction: vi.fn(),
}))

vi.mock('@/app/admin/actions/settings', () => ({
  updateSiteSettingsAction: vi.fn(),
  sendTestEmailAction: (...args: unknown[]) => mockSendTestEmailAction(...args),
}))

describe('Invitation URL resolution, sender domain diagnostics, and admin warning UI', () => {
  afterEach(() => {
    vi.clearAllMocks()
  })

  it('builds invite URL from env and rejects missing or localhost/127.0.0.1 URLs in production', () => {
    expect(
      resolveInviteSiteUrl({
        NODE_ENV: 'production',
        NEXT_PUBLIC_SITE_URL: 'https://stimsolutions.com/some-path',
      } as unknown as NodeJS.ProcessEnv)
    ).toBe('https://stimsolutions.com')

    expect(
      resolveInviteSiteUrl({
        NODE_ENV: 'production',
        BETTER_AUTH_URL: 'https://admin.stimsolutions.com',
      } as unknown as NodeJS.ProcessEnv)
    ).toBe('https://admin.stimsolutions.com')

    expect(
      resolveInviteSiteUrl({
        NODE_ENV: 'production',
        VERCEL_ENV: 'preview',
        VERCEL_URL: 'stim-preview-123.vercel.app',
      } as unknown as NodeJS.ProcessEnv)
    ).toBe('https://stim-preview-123.vercel.app')

    expect(() =>
      resolveInviteSiteUrl({
        NODE_ENV: 'production',
      } as unknown as NodeJS.ProcessEnv)
    ).toThrow(/missing|not configured/i)

    expect(() =>
      resolveInviteSiteUrl({
        NODE_ENV: 'production',
        NEXT_PUBLIC_SITE_URL: 'http://localhost:3000',
      } as unknown as NodeJS.ProcessEnv)
    ).toThrow(/localhost/i)

    expect(() =>
      resolveInviteSiteUrl({
        NODE_ENV: 'production',
        BETTER_AUTH_URL: 'http://127.0.0.1:3000',
      } as unknown as NodeJS.ProcessEnv)
    ).toThrow(/127\.0\.0\.1/i)

    expect(
      resolveInviteSiteUrl({
        NODE_ENV: 'development',
        NEXT_PUBLIC_SITE_URL: 'http://localhost:3000',
      } as unknown as NodeJS.ProcessEnv)
    ).toBe('http://localhost:3000')
  })

  it('flags resend.dev and free-mail EMAIL_FROM domains and allows verified custom domains', () => {
    expect(extractEmailDomain('Stim Solutions <hello@stimsolutions.com>')).toBe('stimsolutions.com')
    expect(extractEmailDomain('onboarding@resend.dev')).toBe('resend.dev')

    expect(isRestrictedSenderDomain('resend.dev')).toBe(true)
    expect(isRestrictedSenderDomain('gmail.com')).toBe(true)
    expect(isRestrictedSenderDomain('outlook.com')).toBe(true)
    expect(isRestrictedSenderDomain('yahoo.com')).toBe(true)
    expect(isRestrictedSenderDomain('stimsolutions.com')).toBe(false)

    expect(
      getSenderEmailDiagnostics({
        EMAIL_FROM: 'Stim Solutions <no-reply@gmail.com>',
      } as unknown as NodeJS.ProcessEnv)
    ).toMatchObject({
      emailFromDomain: 'gmail.com',
      isUnverifiedOrFreeMail: true,
    })

    expect(
      getSenderEmailDiagnostics({
        EMAIL_FROM: 'Stim Solutions <no-reply@stimsolutions.com>',
      } as unknown as NodeJS.ProcessEnv)
    ).toMatchObject({
      emailFromDomain: 'stimsolutions.com',
      isUnverifiedOrFreeMail: false,
    })

    expect(
      sanitizeEmailError('Domain not verified\n    at Resend.send (/app/node_modules/x.js:1)')
    ).toBe('Domain not verified')
  })

  it('shows warning banner (not green success), copy feedback, delivery status, and resend on UsersAdminClient', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined)
    Object.assign(navigator, { clipboard: { writeText } })

    mockInviteUserAction.mockResolvedValueOnce({
      ok: true,
      data: {
        inviteUrl: 'https://stimsolutions.com/accept-invite?token=one-time-tok',
        emailStatus: 'failed',
        emailError: 'You can only send testing emails to your own email address.',
      },
    })

    mockResendInvitationAction.mockResolvedValueOnce({
      ok: true,
      data: {
        inviteUrl: 'https://stimsolutions.com/accept-invite?token=fresh-tok',
        emailStatus: 'sent',
        emailError: null,
      },
    })

    const { default: UsersAdminClient } = await import('@/components/admin/UsersAdminClient')
    render(
      <UsersAdminClient
        currentUserId="admin-1"
        users={[
          {
            id: 'admin-1',
            name: 'Admin',
            email: 'admin@stimsolutions.com',
            role: 'admin',
            disabled: false,
            createdAt: '2026-12-08T00:00:00.000Z',
          },
        ]}
        invitations={[
          {
            id: '11111111-1111-4111-8111-111111111111',
            email: 'teammate@example.com',
            role: 'editor',
            createdAt: '2026-12-08T10:00:00.000Z',
            expiresAt: '2026-12-10T10:00:00.000Z',
            expired: false,
            acceptedAt: null,
            revokedAt: null,
            emailDeliveryStatus: 'failed',
            emailDeliveryError: 'Domain not verified',
          },
        ]}
      />
    )

    expect(screen.getByText(/Email: failed/i)).toBeInTheDocument()
    expect(screen.getByText('Domain not verified')).toBeInTheDocument()

    fireEvent.change(screen.getByLabelText(/email address/i), {
      target: { value: 'new@example.com' },
    })
    fireEvent.click(screen.getByRole('button', { name: /send invitation/i }))

    const banner = await screen.findByRole('alert')
    expect(banner).toHaveTextContent('Invitation created, but the email was not sent')
    expect(banner).toHaveTextContent('You can only send testing emails to your own email address.')
    expect(banner.style.color).toBe('rgb(252, 211, 77)')

    expect(
      screen.getByText('https://stimsolutions.com/accept-invite?token=one-time-tok')
    ).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /^copy$/i }))
    await waitFor(() => {
      expect(writeText).toHaveBeenCalledWith(
        'https://stimsolutions.com/accept-invite?token=one-time-tok'
      )
      expect(screen.getByRole('button', { name: /^copied$/i })).toBeInTheDocument()
    })

    fireEvent.click(screen.getByRole('button', { name: /resend email/i }))
    const statusBanner = await screen.findByRole('status')
    expect(statusBanner).toHaveTextContent(/invitation email resent/i)
    expect(
      screen.getByText('https://stimsolutions.com/accept-invite?token=fresh-tok')
    ).toBeInTheDocument()
  })

  it('shows persistent free-mail/resend.dev notice and Send test email button in SettingsAdminClient', async () => {
    mockSendTestEmailAction.mockResolvedValueOnce({
      ok: true,
      data: { status: 'sent', error: null },
    })

    const { default: SettingsAdminClient } = await import('@/components/admin/SettingsAdminClient')
    const baseInitial = {
      companyName: 'Stim Solutions',
      tagline: 'Build. Scale. Grow.',
      heroEyebrow: 'Tech · Creative · Agency',
      heroHeadline: 'Where Tech\nMeets Creativity',
      heroSubheadline: 'Subheadline copy',
      processTitle: 'How the work gets done',
      processSubtitle: '',
      productsTitle: 'Products we offer',
      productsSubtitle: '',
      productsCtaLabel: 'Start a Project',
      productsCtaHref: '#contact',
      pricingOptionPrimaryLabel: '',
      pricingOptionAltLabel: '',
      aboutEyebrow: 'About Us',
      aboutTitle: 'About Us',
      aboutText: 'About text',
      contactEmail: 'hello@stimsolutions.com',
      contactWebsite: 'https://stimsolutions.com',
      contactHours: 'Mon-Fri',
      footerTagline: 'Tagline',
      socialLinks: {},
      footerLinks: [],
      marqueeMedia: [],
      decorativeImages: {},
      seoTitle: 'Stim',
      seoDescription: 'Desc',
      ogImageMediaId: null,
    }

    const { rerender } = render(
      <SettingsAdminClient
        initial={baseInitial}
        mediaOptions={[]}
        emailDiagnostics={{
          emailFromDomain: 'resend.dev',
          isUnverifiedOrFreeMail: true,
          hasResendKey: true,
          hasAdminNotificationEmail: true,
        }}
      />
    )

    expect(screen.getByTestId('email-domain-warning')).toHaveTextContent(
      'Email only reaches your own address until a domain is verified in Resend'
    )

    fireEvent.click(screen.getByRole('button', { name: /send test email/i }))
    expect(await screen.findByRole('status')).toHaveTextContent(
      /test email sent to ADMIN_NOTIFICATION_EMAIL/i
    )

    rerender(
      <SettingsAdminClient
        initial={baseInitial}
        mediaOptions={[]}
        emailDiagnostics={{
          emailFromDomain: 'stimsolutions.com',
          isUnverifiedOrFreeMail: false,
          hasResendKey: true,
          hasAdminNotificationEmail: true,
        }}
      />
    )
    expect(screen.queryByTestId('email-domain-warning')).toBeNull()
  })
})
