import { Suspense } from 'react'
import type { Metadata } from 'next'
import AuthShell from '@/components/auth/AuthShell'
import ResetPasswordForm from '@/components/auth/ResetPasswordForm'

export const metadata: Metadata = {
  title: 'Set New Password — Stim Solutions',
  robots: { index: false, follow: false },
}

export default function ResetPasswordPage() {
  return (
    <AuthShell
      title="Set New Password"
      subtitle="Choose a strong password of at least 8 characters."
    >
      <Suspense fallback={<p style={{ color: 'rgba(255,255,255,0.6)', fontSize: 14 }}>Loading…</p>}>
        <ResetPasswordForm />
      </Suspense>
    </AuthShell>
  )
}
