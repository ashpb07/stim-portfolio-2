import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import AuthShell from '@/components/auth/AuthShell'
import LoginForm from '@/components/auth/LoginForm'
import { getOptionalSession } from '@/lib/auth/permissions'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'Admin Sign In — Stim Solutions',
  robots: { index: false, follow: false },
}

export default async function LoginPage() {
  const actor = await getOptionalSession()
  if (actor) {
    redirect('/admin')
  }

  return (
    <AuthShell
      title="Admin Sign In"
      subtitle="Authorized Stim Solutions team members only. Public registration is disabled."
    >
      <LoginForm />
    </AuthShell>
  )
}
