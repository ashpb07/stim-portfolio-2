'use client'

import { useState, type FormEvent } from 'react'
import { useRouter } from 'next/navigation'
import { authClient } from '@/lib/auth/client'

export default function AccountSecurityClient({
  email,
  name,
  role,
}: {
  email: string
  name: string
  role: string
}) {
  const router = useRouter()
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [revokeOthers, setRevokeOthers] = useState(true)
  const [msg, setMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null)
  const [busy, setBusy] = useState(false)

  const handleChangePassword = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setMsg(null)
    if (newPassword.length < 8) {
      setMsg({ type: 'err', text: 'New password must be at least 8 characters.' })
      return
    }
    if (newPassword !== confirmPassword) {
      setMsg({ type: 'err', text: 'New passwords do not match.' })
      return
    }

    setBusy(true)
    try {
      const res = await authClient.changePassword({
        currentPassword,
        newPassword,
        revokeOtherSessions: revokeOthers,
      })
      if (res.error) {
        setMsg({ type: 'err', text: res.error.message || 'Could not change password.' })
        return
      }
      setCurrentPassword('')
      setNewPassword('')
      setConfirmPassword('')
      setMsg({ type: 'ok', text: 'Password updated successfully.' })
    } catch {
      setMsg({ type: 'err', text: 'Unexpected error updating password.' })
    } finally {
      setBusy(false)
    }
  }

  const handleSignOutEverywhere = async () => {
    setBusy(true)
    setMsg(null)
    try {
      await authClient.revokeSessions()
      await authClient.signOut()
      router.push('/login')
      router.refresh()
    } catch {
      setMsg({ type: 'err', text: 'Could not revoke all sessions.' })
      setBusy(false)
    }
  }

  return (
    <div style={{ display: 'grid', gap: 24, maxWidth: 640 }}>
      <section className="glass-dark" style={{ borderRadius: 16, padding: 24 }}>
        <h2 className="display" style={{ fontSize: '1.35rem', marginBottom: 8 }}>
          Account Profile
        </h2>
        <p style={{ color: 'rgba(255,255,255,0.7)', fontSize: 14 }}>
          {name} · {email} · Role: <strong style={{ textTransform: 'uppercase' }}>{role}</strong>
        </p>
      </section>

      <section className="glass-dark" style={{ borderRadius: 16, padding: 24 }}>
        <h2 className="display" style={{ fontSize: '1.35rem', marginBottom: 16 }}>
          Change Password
        </h2>
        <form onSubmit={handleChangePassword} style={{ display: 'grid', gap: 14 }}>
          <div>
            <label
              htmlFor="sec-cur"
              className="label"
              style={{ display: 'block', marginBottom: 6 }}
            >
              Current Password
            </label>
            <input
              id="sec-cur"
              type="password"
              required
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              className="c-input"
            />
          </div>
          <div>
            <label
              htmlFor="sec-new"
              className="label"
              style={{ display: 'block', marginBottom: 6 }}
            >
              New Password
            </label>
            <input
              id="sec-new"
              type="password"
              required
              minLength={8}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="c-input"
            />
          </div>
          <div>
            <label
              htmlFor="sec-cnf"
              className="label"
              style={{ display: 'block', marginBottom: 6 }}
            >
              Confirm New Password
            </label>
            <input
              id="sec-cnf"
              type="password"
              required
              minLength={8}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="c-input"
            />
          </div>
          <label
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              fontSize: 13,
              color: 'rgba(255,255,255,0.75)',
            }}
          >
            <input
              type="checkbox"
              checked={revokeOthers}
              onChange={(e) => setRevokeOthers(e.target.checked)}
            />
            Sign out other active devices when changing password
          </label>
          {msg && (
            <p
              role={msg.type === 'err' ? 'alert' : 'status'}
              style={{
                fontSize: 13,
                color: msg.type === 'err' ? '#fca5a5' : '#86efac',
              }}
            >
              {msg.text}
            </p>
          )}
          <div>
            <button type="submit" disabled={busy} className="btn-primary">
              {busy ? 'Updating…' : 'Update Password'}
            </button>
          </div>
        </form>
      </section>

      <section className="glass-dark" style={{ borderRadius: 16, padding: 24 }}>
        <h2 className="display" style={{ fontSize: '1.35rem', marginBottom: 8 }}>
          Sessions
        </h2>
        <p style={{ color: 'rgba(255,255,255,0.62)', fontSize: 14, marginBottom: 16 }}>
          Revoke every active session across all browsers and devices, including this one.
        </p>
        <button
          type="button"
          disabled={busy}
          onClick={handleSignOutEverywhere}
          style={{
            padding: '10px 20px',
            borderRadius: 980,
            border: '1px solid rgba(239,68,68,0.45)',
            background: 'rgba(239,68,68,0.14)',
            color: '#fca5a5',
            fontSize: 13,
            fontWeight: 500,
            cursor: 'pointer',
          }}
        >
          Sign Out Everywhere
        </button>
      </section>
    </div>
  )
}
