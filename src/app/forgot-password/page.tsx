import type { Metadata } from 'next'
import AuthShell from '@/components/auth/AuthShell'
import ForgotPasswordForm from '@/components/auth/ForgotPasswordForm'

export const metadata: Metadata = {
  title: 'Forgot Password — Stim Solutions',
  robots: { index: false, follow: false },
}

export default function ForgotPasswordPage() {
  return (
    <AuthShell
      title="Reset Password"
      subtitle="Enter your email address and we will send you a password reset link if your account exists."
    >
      <ForgotPasswordForm />
    </AuthShell>
  )
}
