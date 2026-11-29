'use client'

import { useState, type FormEvent } from 'react'
import Link from 'next/link'
import { authClient } from '@/lib/auth/client'

export default function ForgotPasswordForm() {
  const [email, setEmail] = useState('')
  const [status, setStatus] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setError(null)
    setStatus(null)
    if (!email.trim()) {
      setError('Please enter your email address.')
      return
    }
    setSubmitting(true)
    try {
      const origin = typeof window !== 'undefined' ? window.location.origin : ''
      const res = await authClient.requestPasswordReset({
        email: email.trim(),
        redirectTo: `${origin}/reset-password`,
      })
      if (res.error && res.error.status === 429) {
        setError('Too many attempts. Please try again later.')
        return
      }
      setStatus('If an active account matches that email, a password reset link has been sent.')
    } catch {
      setError('Unable to process request right now.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      style={{ display: 'flex', flexDirection: 'column', gap: 16 }}
    >
      <div>
        <label
          htmlFor="forgot-email"
          className="label"
          style={{ display: 'block', marginBottom: 8 }}
        >
          Email Address
        </label>
        <input
          id="forgot-email"
          name="email"
          type="email"
          autoComplete="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="you@stimsolutions.com"
          className="c-input"
        />
      </div>

      {error && (
        <p role="alert" style={{ color: '#fca5a5', fontSize: 13 }}>
          {error}
        </p>
      )}
      {status && (
        <p
          role="status"
          style={{
            color: '#93c5fd',
            background: 'rgba(0,113,227,0.14)',
            border: '1px solid rgba(0,113,227,0.35)',
            borderRadius: 10,
            padding: '10px 14px',
            fontSize: 13,
            lineHeight: 1.5,
          }}
        >
          {status}
        </p>
      )}

      <button
        type="submit"
        disabled={submitting}
        className="btn-primary"
        style={{ justifyContent: 'center', padding: '13px 24px' }}
      >
        {submitting ? 'Sending…' : 'Send Reset Link'}
      </button>

      <div style={{ textAlign: 'center', marginTop: 4 }}>
        <Link href="/login" style={{ color: 'rgba(255,255,255,0.6)', fontSize: 13 }}>
          Back to Sign In
        </Link>
      </div>
    </form>
  )
}
