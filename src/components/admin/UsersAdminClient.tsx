'use client'

import { useState, type FormEvent } from 'react'
import { useRouter } from 'next/navigation'
import type { EmailDeliveryStatus, UserRole } from '@/db/schema'
import {
  inviteUserAction,
  resendInvitationAction,
  revokeInvitationAction,
  toggleUserDisabledAction,
  updateUserRoleAction,
} from '@/app/admin/actions/users'

interface AdminUserRow {
  id: string
  name: string
  email: string
  role: UserRole
  disabled: boolean
  createdAt: string
}

export interface AdminInvitationRow {
  id: string
  email: string
  role: UserRole
  createdAt: string
  expiresAt: string
  expired: boolean
  acceptedAt: string | null
  revokedAt: string | null
  emailDeliveryStatus: EmailDeliveryStatus | null
  emailDeliveryError: string | null
}

type FeedbackState = {
  type: 'ok' | 'warn' | 'err'
  text: string
  detail?: string | null
} | null

function deliveryBadgeStyle(status: EmailDeliveryStatus | null): {
  color: string
  label: string
} {
  switch (status) {
    case 'sent':
      return { color: '#86efac', label: 'Email: sent' }
    case 'failed':
      return { color: '#fcd34d', label: 'Email: failed' }
    case 'pending':
      return { color: '#93c5fd', label: 'Email: pending' }
    case 'skipped':
      return { color: 'rgba(255,255,255,0.58)', label: 'Email: skipped' }
    default:
      return { color: 'rgba(255,255,255,0.52)', label: 'Email: unknown' }
  }
}

export default function UsersAdminClient({
  currentUserId,
  users,
  invitations,
}: {
  currentUserId: string
  users: AdminUserRow[]
  invitations: AdminInvitationRow[]
}) {
  const router = useRouter()
  const [email, setEmail] = useState('')
  const [role, setRole] = useState<UserRole>('editor')
  const [busy, setBusy] = useState(false)
  const [feedback, setFeedback] = useState<FeedbackState>(null)
  const [generatedLink, setGeneratedLink] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)
  const [confirmDisable, setConfirmDisable] = useState<AdminUserRow | null>(null)

  const handleInvite = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setFeedback(null)
    setGeneratedLink(null)
    setCopied(false)

    const res = await inviteUserAction({ email, role })
    setBusy(false)

    if (!res.ok) {
      setFeedback({ type: 'err', text: res.error })
      return
    }

    setEmail('')
    setGeneratedLink(res.data?.inviteUrl ?? null)
    if (res.data?.emailStatus === 'sent') {
      setFeedback({ type: 'ok', text: 'Invitation email sent.' })
    } else {
      setFeedback({
        type: 'warn',
        text: 'Invitation created, but the email was not sent',
        detail:
          res.data?.emailError ||
          'Share the one-time invite link below manually, or verify your Resend domain.',
      })
    }
    router.refresh()
  }

  const handleResendInvite = async (id: string) => {
    setBusy(true)
    setFeedback(null)
    setGeneratedLink(null)
    setCopied(false)

    const res = await resendInvitationAction(id)
    setBusy(false)

    if (!res.ok) {
      setFeedback({ type: 'err', text: res.error })
      return
    }

    setGeneratedLink(res.data?.inviteUrl ?? null)
    if (res.data?.emailStatus === 'sent') {
      setFeedback({ type: 'ok', text: 'Invitation email resent with a fresh single-use token.' })
    } else {
      setFeedback({
        type: 'warn',
        text: 'Invitation created, but the email was not sent',
        detail:
          res.data?.emailError ||
          'A fresh one-time link was generated below. Share it manually or check Resend domain verification.',
      })
    }
    router.refresh()
  }

  const handleCopyLink = async () => {
    if (!generatedLink) return
    try {
      await navigator.clipboard.writeText(generatedLink)
      setCopied(true)
      setTimeout(() => setCopied(false), 2500)
    } catch {
      setFeedback({
        type: 'warn',
        text: 'Could not copy automatically — please copy the link manually.',
      })
    }
  }

  const handleRoleChange = async (userId: string, nextRole: UserRole) => {
    setBusy(true)
    setFeedback(null)
    const res = await updateUserRoleAction(userId, nextRole)
    setBusy(false)
    if (!res.ok) {
      setFeedback({ type: 'err', text: res.error })
      return
    }
    setFeedback({ type: 'ok', text: 'User role updated.' })
    router.refresh()
  }

  const handleToggleDisable = async (u: AdminUserRow, disable: boolean) => {
    setBusy(true)
    setFeedback(null)
    const res = await toggleUserDisabledAction(u.id, disable)
    setBusy(false)
    if (!res.ok) {
      setFeedback({ type: 'err', text: res.error })
      return
    }
    setConfirmDisable(null)
    setFeedback({
      type: 'ok',
      text: disable
        ? `${u.email} disabled and all active sessions revoked.`
        : `${u.email} re-enabled.`,
    })
    router.refresh()
  }

  const handleRevokeInvite = async (id: string) => {
    setBusy(true)
    const res = await revokeInvitationAction(id)
    setBusy(false)
    if (!res.ok) {
      setFeedback({ type: 'err', text: res.error })
      return
    }
    setFeedback({ type: 'ok', text: 'Invitation revoked.' })
    router.refresh()
  }

  return (
    <div style={{ display: 'grid', gap: 24 }}>
      <div>
        <h1 className="display" style={{ fontSize: '2rem', marginBottom: 4 }}>
          Users &amp; Invitations
        </h1>
        <p style={{ color: 'rgba(255,255,255,0.58)', fontSize: 14 }}>
          Invite team members with single-use 48-hour links, manage roles, and revoke access.
        </p>
      </div>

      {feedback && (
        <div
          role={feedback.type === 'ok' ? 'status' : 'alert'}
          style={{
            padding: '12px 14px',
            borderRadius: 10,
            fontSize: 13,
            lineHeight: 1.5,
            background:
              feedback.type === 'err'
                ? 'rgba(239,68,68,0.12)'
                : feedback.type === 'warn'
                  ? 'rgba(245,158,11,0.12)'
                  : 'rgba(34,197,94,0.12)',
            border:
              feedback.type === 'warn'
                ? '1px solid rgba(245,158,11,0.35)'
                : '1px solid transparent',
            color:
              feedback.type === 'err'
                ? '#fca5a5'
                : feedback.type === 'warn'
                  ? '#fcd34d'
                  : '#86efac',
          }}
        >
          <div>
            <strong>{feedback.text}</strong>
          </div>
          {feedback.detail && (
            <div style={{ marginTop: 4, fontSize: 12, opacity: 0.92 }}>{feedback.detail}</div>
          )}
        </div>
      )}

      {/* Invite Form */}
      <form
        onSubmit={handleInvite}
        className="glass-dark"
        style={{ borderRadius: 16, padding: 20, display: 'grid', gap: 14 }}
      >
        <h2 className="display" style={{ fontSize: '1.25rem' }}>
          Invite User
        </h2>
        <div className="contact-row">
          <div>
            <label
              htmlFor="inv-email"
              className="label"
              style={{ display: 'block', marginBottom: 6 }}
            >
              Email Address
            </label>
            <input
              id="inv-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="teammate@stimsolutions.com"
              className="c-input"
            />
          </div>
          <div>
            <label
              htmlFor="inv-role"
              className="label"
              style={{ display: 'block', marginBottom: 6 }}
            >
              Role
            </label>
            <select
              id="inv-role"
              value={role}
              onChange={(e) => setRole(e.target.value as UserRole)}
              className="c-input"
            >
              <option value="editor" style={{ color: '#000' }}>
                Editor
              </option>
              <option value="admin" style={{ color: '#000' }}>
                Admin
              </option>
            </select>
          </div>
        </div>
        <div>
          <button type="submit" disabled={busy} className="btn-primary">
            {busy ? 'Creating Invite…' : 'Send Invitation'}
          </button>
        </div>

        {generatedLink && (
          <div
            style={{
              padding: 12,
              borderRadius: 10,
              background: 'rgba(0,113,227,0.14)',
              border: '1px solid rgba(0,113,227,0.35)',
              fontSize: 12,
              display: 'grid',
              gap: 8,
            }}
          >
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: 10,
                flexWrap: 'wrap',
              }}
            >
              <strong>One-time Invite URL (shown once — token is hashed in DB):</strong>
              <button
                type="button"
                onClick={handleCopyLink}
                className="btn-secondary"
                style={{ padding: '4px 12px', fontSize: 12 }}
              >
                {copied ? 'Copied' : 'Copy'}
              </button>
            </div>
            <div style={{ wordBreak: 'break-all' }}>{generatedLink}</div>
          </div>
        )}
      </form>

      {/* Active & Disabled Users */}
      <section className="glass-dark" style={{ borderRadius: 16, padding: 20 }}>
        <h2 className="display" style={{ fontSize: '1.25rem', marginBottom: 14 }}>
          Team Accounts ({users.length})
        </h2>
        <div style={{ display: 'grid', gap: 10 }}>
          {users.map((u) => (
            <div
              key={u.id}
              style={{
                padding: 14,
                borderRadius: 12,
                border: '1px solid rgba(255,255,255,0.08)',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: 12,
              }}
            >
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <strong>{u.name}</strong>
                  {u.id === currentUserId && (
                    <span style={{ fontSize: 11, color: '#93c5fd' }}>(you)</span>
                  )}
                  {u.disabled && (
                    <span style={{ fontSize: 11, color: '#fca5a5', textTransform: 'uppercase' }}>
                      Disabled
                    </span>
                  )}
                </div>
                <div style={{ fontSize: 13, color: 'rgba(255,255,255,0.6)' }}>{u.email}</div>
              </div>

              <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                <select
                  aria-label={`Role for ${u.email}`}
                  disabled={busy}
                  value={u.role}
                  onChange={(e) => handleRoleChange(u.id, e.target.value as UserRole)}
                  className="c-input"
                  style={{ width: 110, padding: '6px 10px', fontSize: 13 }}
                >
                  <option value="editor" style={{ color: '#000' }}>
                    Editor
                  </option>
                  <option value="admin" style={{ color: '#000' }}>
                    Admin
                  </option>
                </select>

                {u.disabled ? (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleToggleDisable(u, false)}
                    className="btn-secondary"
                    style={{ padding: '6px 12px', fontSize: 12 }}
                  >
                    Re-enable
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={busy || u.id === currentUserId}
                    onClick={() => setConfirmDisable(u)}
                    style={{
                      padding: '6px 12px',
                      borderRadius: 999,
                      border: '1px solid rgba(239,68,68,0.4)',
                      background: 'transparent',
                      color: u.id === currentUserId ? 'rgba(255,255,255,0.3)' : '#fca5a5',
                      fontSize: 12,
                      cursor: u.id === currentUserId ? 'not-allowed' : 'pointer',
                    }}
                  >
                    Disable
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Invitations */}
      <section className="glass-dark" style={{ borderRadius: 16, padding: 20 }}>
        <h2 className="display" style={{ fontSize: '1.25rem', marginBottom: 14 }}>
          Invitations ({invitations.length})
        </h2>
        <div style={{ display: 'grid', gap: 10 }}>
          {invitations.length === 0 ? (
            <p style={{ color: 'rgba(255,255,255,0.55)', fontSize: 14 }}>No invitations yet.</p>
          ) : (
            invitations.map((inv) => {
              const state = inv.acceptedAt
                ? 'Accepted'
                : inv.revokedAt
                  ? 'Revoked'
                  : inv.expired
                    ? 'Expired'
                    : 'Pending'
              const deliveryBadge = deliveryBadgeStyle(inv.emailDeliveryStatus)

              return (
                <div
                  key={inv.id}
                  style={{
                    padding: 12,
                    borderRadius: 12,
                    border: '1px solid rgba(255,255,255,0.08)',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    flexWrap: 'wrap',
                    gap: 10,
                  }}
                >
                  <div style={{ display: 'grid', gap: 4 }}>
                    <div
                      style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}
                    >
                      <strong>{inv.email}</strong>
                      <span style={{ fontSize: 12 }}>· {inv.role}</span>
                      <span
                        style={{
                          fontSize: 12,
                          color:
                            state === 'Accepted'
                              ? '#86efac'
                              : state === 'Pending'
                                ? '#93c5fd'
                                : 'rgba(255,255,255,0.58)',
                        }}
                      >
                        · {state}
                      </span>
                      <span style={{ fontSize: 12, color: deliveryBadge.color }}>
                        · {deliveryBadge.label}
                      </span>
                    </div>
                    <div style={{ fontSize: 11, color: 'rgba(255,255,255,0.5)' }}>
                      Created {new Date(inv.createdAt).toLocaleString()} · Expires{' '}
                      {new Date(inv.expiresAt).toLocaleString()}
                    </div>
                    {inv.emailDeliveryStatus === 'failed' && inv.emailDeliveryError && (
                      <div style={{ fontSize: 12, color: '#fcd34d' }}>{inv.emailDeliveryError}</div>
                    )}
                  </div>
                  {state === 'Pending' && (
                    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleResendInvite(inv.id)}
                        className="btn-secondary"
                        style={{ padding: '5px 12px', fontSize: 12 }}
                      >
                        Resend email
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleRevokeInvite(inv.id)}
                        className="btn-secondary"
                        style={{ padding: '5px 12px', fontSize: 12 }}
                      >
                        Revoke
                      </button>
                    </div>
                  )}
                </div>
              )
            })
          )}
        </div>
      </section>

      {confirmDisable && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Confirm disable user"
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(0,0,0,0.75)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 16,
            zIndex: 100,
          }}
        >
          <div
            className="glass-dark"
            style={{ maxWidth: 440, width: '100%', borderRadius: 20, padding: 24 }}
          >
            <h3 className="display" style={{ fontSize: '1.25rem', marginBottom: 10 }}>
              Disable {confirmDisable.email}?
            </h3>
            <p style={{ color: 'rgba(255,255,255,0.68)', fontSize: 14, marginBottom: 18 }}>
              This will immediately revoke all active sessions for this user and block sign-in.
            </p>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
              <button
                type="button"
                onClick={() => setConfirmDisable(null)}
                className="btn-secondary"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => handleToggleDisable(confirmDisable, true)}
                style={{
                  padding: '8px 16px',
                  borderRadius: 999,
                  border: 'none',
                  background: '#dc2626',
                  color: '#fff',
                  fontSize: 13,
                  cursor: 'pointer',
                }}
              >
                Disable &amp; Revoke Sessions
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
