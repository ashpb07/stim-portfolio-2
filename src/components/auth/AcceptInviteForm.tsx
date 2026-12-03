'use client'

import { useState, type FormEvent } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'

interface AcceptInviteFormProps {
  token: string
  email: string
  role: string
}

export default function AcceptInviteForm({ token, email, role }: AcceptInviteFormProps) {
  const router = useRouter()
  const [name, setName] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setError(null)
    if (name.trim().length < 2) {
      setError('Please enter your full name.')
      return
    }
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
      const res = await fetch('/api/invitations/accept', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, name: name.trim(), password }),
      })
      const payload = (await res.json()) as { error?: string }
      if (!res.ok) {
        setError(payload.error || 'Could not accept invitation.')
        return
      }
      router.push('/login')
    } catch {
      setError('Network error while accepting invitation.')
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
      <div
        style={{
          padding: '10px 14px',
          borderRadius: 10,
          background: 'rgba(255,255,255,0.04)',
          border: '1px solid rgba(255,255,255,0.08)',
          fontSize: 13,
          color: 'rgba(255,255,255,0.75)',
        }}
      >
        Invited account: <strong>{email}</strong> ({role})
      </div>

      <div>
        <label
          htmlFor="invite-name"
          className="label"
          style={{ display: 'block', marginBottom: 8 }}
        >
          Your Name
        </label>
        <input
          id="invite-name"
          type="text"
          required
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Your full name"
          className="c-input"
        />
      </div>

      <div>
        <label
          htmlFor="invite-password"
          className="label"
          style={{ display: 'block', marginBottom: 8 }}
        >
          Password
        </label>
        <input
          id="invite-password"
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
          htmlFor="invite-confirm"
          className="label"
          style={{ display: 'block', marginBottom: 8 }}
        >
          Confirm Password
        </label>
        <input
          id="invite-confirm"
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
        {submitting ? 'Creating Account…' : 'Activate Account'}
      </button>

      <div style={{ textAlign: 'center' }}>
        <Link href="/login" style={{ color: 'rgba(255,255,255,0.55)', fontSize: 13 }}>
          Already have an account? Sign in
        </Link>
      </div>
    </form>
  )
}
