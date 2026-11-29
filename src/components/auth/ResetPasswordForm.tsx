'use client'

import { useState, type FormEvent } from 'react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { authClient } from '@/lib/auth/client'

export default function ResetPasswordForm() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const token = searchParams.get('token') ?? ''

  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState(false)
  const [submitting, setSubmitting] = useState(false)

  if (!token) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        <p role="alert" style={{ color: '#fca5a5', fontSize: 14, lineHeight: 1.6 }}>
          This password reset link is missing or invalid. Please request a new reset link.
        </p>
        <Link href="/forgot-password" className="btn-primary" style={{ justifyContent: 'center' }}>
          Request New Link
        </Link>
      </div>
    )
  }

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setError(null)

    if (password.length < 8) {
      setError('Password must be at least 8 characters long.')
      return
    }
    if (password !== confirm) {
      setError('Passwords do not match.')
      return
    }

    setSubmitting(true)
    try {
      const res = await authClient.resetPassword({
        newPassword: password,
        token,
      })
      if (res.error) {
        setError('This reset link is invalid or has expired.')
        return
      }
      setSuccess(true)
      setTimeout(() => {
        router.push('/login')
      }, 1500)
    } catch {
      setError('Unable to reset password right now.')
    } finally {
      setSubmitting(false)
    }
  }

  if (success) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        <p role="status" style={{ color: '#86efac', fontSize: 14, lineHeight: 1.6 }}>
          Your password has been updated. Redirecting to sign in…
        </p>
        <Link href="/login" className="btn-primary" style={{ justifyContent: 'center' }}>
          Sign In Now
        </Link>
      </div>
    )
  }

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      style={{ display: 'flex', flexDirection: 'column', gap: 16 }}
    >
      <div>
        <label
          htmlFor="reset-password"
          className="label"
          style={{ display: 'block', marginBottom: 8 }}
        >
          New Password
        </label>
        <input
          id="reset-password"
          type="password"
          autoComplete="new-password"
          minLength={8}
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="Minimum 8 characters"
          className="c-input"
        />
      </div>

      <div>
        <label
          htmlFor="reset-password-confirm"
          className="label"
          style={{ display: 'block', marginBottom: 8 }}
        >
          Confirm New Password
        </label>
        <input
          id="reset-password-confirm"
          type="password"
          autoComplete="new-password"
          minLength={8}
          required
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
          placeholder="Repeat password"
          className="c-input"
        />
      </div>

      {error && (
        <p role="alert" style={{ color: '#fca5a5', fontSize: 13 }}>
          {error}
        </p>
      )}

      <button
        type="submit"
        disabled={submitting}
        className="btn-primary"
        style={{ justifyContent: 'center', padding: '13px 24px' }}
      >
        {submitting ? 'Updating…' : 'Update Password'}
      </button>
    </form>
  )
}
