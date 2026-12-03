import type { Metadata } from 'next'
import Link from 'next/link'
import AuthShell from '@/components/auth/AuthShell'
import AcceptInviteForm from '@/components/auth/AcceptInviteForm'
import { verifyInvitationToken } from '@/lib/auth/invitations'
import { isDatabaseConfigured } from '@/db'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'Accept Invitation — Stim Solutions',
  robots: { index: false, follow: false },
}

interface AcceptInvitePageProps {
  searchParams: Promise<{ token?: string }>
}

export default async function AcceptInvitePage({ searchParams }: AcceptInvitePageProps) {
  const { token } = await searchParams
  const invite = token && isDatabaseConfigured() ? await verifyInvitationToken(token) : null

  if (!token || !invite) {
    return (
      <AuthShell
        title="Invitation Unavailable"
        subtitle="This invitation link is invalid, has expired, or has already been used."
      >
        <Link
          href="/login"
          className="btn-primary"
          style={{ justifyContent: 'center', width: '100%' }}
        >
          Go to Sign In
        </Link>
      </AuthShell>
    )
  }

  return (
    <AuthShell
      title="Accept Invitation"
      subtitle="Set up your Stim Solutions account credentials below."
    >
      <AcceptInviteForm token={token} email={invite.email} role={invite.role} />
    </AuthShell>
  )
}
