'use client'

import { useState, type FormEvent } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import type { EmailDeliveryStatus, EmailKind, LeadStatus } from '@/db/schema'
import { LEAD_STATUSES } from '@/lib/validation/leads'
import {
  addLeadNoteAction,
  deleteLeadAction,
  retryLeadEmailAction,
  updateLeadStatusAction,
} from '@/app/admin/actions/leads'

export interface LeadNoteItem {
  id: string
  body: string
  authorEmail: string
  createdAt: string
}

export interface LeadEmailItem {
  id: string
  kind: EmailKind
  recipientEmail: string
  status: EmailDeliveryStatus
  errorMessage: string | null
  attempts: number
  lastAttemptAt: string
}

export interface LeadInboxItem {
  id: string
  name: string
  email: string
  company?: string | null
  projectType: string
  message: string
  status: LeadStatus
  createdAt: string
  notes: LeadNoteItem[]
  deliveries: LeadEmailItem[]
}

export default function LeadsInboxClient({
  leads,
  canDelete,
  statusFilter,
  queryFilter,
  page,
  totalPages,
  totalCount,
}: {
  leads: LeadInboxItem[]
  canDelete: boolean
  statusFilter: string
  queryFilter: string
  page: number
  totalPages: number
  totalCount: number
}) {
  const router = useRouter()
  const [noteDrafts, setNoteDrafts] = useState<Record<string, string>>({})
  const [confirmDelete, setConfirmDelete] = useState<LeadInboxItem | null>(null)
  const [busy, setBusy] = useState(false)
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null)

  const handleStatusChange = async (leadId: string, status: LeadStatus) => {
    setBusy(true)
    setFeedback(null)
    const res = await updateLeadStatusAction(leadId, status)
    setBusy(false)
    if (!res.ok) {
      setFeedback({ type: 'err', text: res.error })
      return
    }
    setFeedback({ type: 'ok', text: `Lead status updated to ${status}.` })
    router.refresh()
  }

  const handleAddNote = async (e: FormEvent, leadId: string) => {
    e.preventDefault()
    const body = noteDrafts[leadId]?.trim() || ''
    if (!body) return
    setBusy(true)
    setFeedback(null)
    const res = await addLeadNoteAction(leadId, body)
    setBusy(false)
    if (!res.ok) {
      setFeedback({ type: 'err', text: res.error })
      return
    }
    setNoteDrafts((prev) => ({ ...prev, [leadId]: '' }))
    setFeedback({ type: 'ok', text: 'Note saved.' })
    router.refresh()
  }

  const handleRetryEmail = async (deliveryId: string) => {
    setBusy(true)
    setFeedback(null)
    const res = await retryLeadEmailAction(deliveryId)
    setBusy(false)
    if (!res.ok) {
      setFeedback({ type: 'err', text: res.error })
      return
    }
    const status = res.data?.status ?? 'unknown'
    setFeedback({
      type: status === 'sent' ? 'ok' : 'err',
      text:
        status === 'sent'
          ? 'Email resent successfully.'
          : `Retry failed: ${res.data?.error || 'Check Resend configuration.'}`,
    })
    router.refresh()
  }

  const handleDelete = async () => {
    if (!confirmDelete) return
    setBusy(true)
    const res = await deleteLeadAction(confirmDelete.id)
    setBusy(false)
    if (!res.ok) {
      setFeedback({ type: 'err', text: res.error })
      return
    }
    setConfirmDelete(null)
    setFeedback({ type: 'ok', text: 'Lead deleted.' })
    router.refresh()
  }

  const exportUrl = `/api/leads/export?status=${encodeURIComponent(statusFilter)}&q=${encodeURIComponent(queryFilter)}`

  return (
    <div style={{ display: 'grid', gap: 20 }}>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: 12,
        }}
      >
        <div>
          <h1 className="display" style={{ fontSize: '2rem', marginBottom: 4 }}>
            Lead Inbox
          </h1>
          <p style={{ color: 'rgba(255,255,255,0.58)', fontSize: 14 }}>
            {totalCount} {totalCount === 1 ? 'enquiry' : 'enquiries'}. Review messages, update
            status, add internal notes, retry failed emails, or export CSV.
          </p>
        </div>
        <a href={exportUrl} className="btn-secondary" style={{ fontSize: 13 }}>
          Export Formula-Safe CSV ↓
        </a>
      </div>

      {/* Filter & Search Bar */}
      <form
        method="GET"
        className="glass-dark"
        style={{
          borderRadius: 14,
          padding: 16,
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit,minmax(180px,1fr))',
          gap: 10,
          alignItems: 'end',
        }}
      >
        <div>
          <label htmlFor="lead-q" className="label" style={{ display: 'block', marginBottom: 6 }}>
            Search
          </label>
          <input
            id="lead-q"
            name="q"
            defaultValue={queryFilter}
            placeholder="Name, email, company, message…"
            className="c-input"
          />
        </div>
        <div>
          <label
            htmlFor="lead-status"
            className="label"
            style={{ display: 'block', marginBottom: 6 }}
          >
            Status
          </label>
          <select id="lead-status" name="status" defaultValue={statusFilter} className="c-input">
            <option value="" style={{ color: '#000' }}>
              All Statuses
            </option>
            {LEAD_STATUSES.map((st) => (
              <option key={st} value={st} style={{ color: '#000' }}>
                {st}
              </option>
            ))}
          </select>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button
            type="submit"
            className="btn-primary"
            style={{ padding: '11px 18px', fontSize: 13 }}
          >
            Filter
          </button>
          <Link
            href="/admin/leads"
            className="btn-secondary"
            style={{ padding: '11px 16px', fontSize: 13 }}
          >
            Reset
          </Link>
        </div>
      </form>

      {feedback && (
        <p
          role={feedback.type === 'err' ? 'alert' : 'status'}
          style={{
            padding: '10px 14px',
            borderRadius: 10,
            fontSize: 13,
            background: feedback.type === 'err' ? 'rgba(239,68,68,0.12)' : 'rgba(34,197,94,0.12)',
            color: feedback.type === 'err' ? '#fca5a5' : '#86efac',
          }}
        >
          {feedback.text}
        </p>
      )}

      {leads.length === 0 ? (
        <div
          className="glass-dark"
          style={{
            borderRadius: 16,
            padding: 36,
            textAlign: 'center',
            color: 'rgba(255,255,255,0.55)',
          }}
        >
          No leads match your current filter.
        </div>
      ) : (
        <div style={{ display: 'grid', gap: 16 }}>
          {leads.map((lead) => (
            <article
              key={lead.id}
              className="glass-dark"
              style={{ borderRadius: 16, padding: 20, display: 'grid', gap: 14 }}
            >
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  flexWrap: 'wrap',
                  gap: 12,
                }}
              >
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                    <strong style={{ fontSize: 16 }}>{lead.name}</strong>
                    <span style={{ color: 'var(--accent-2)', fontSize: 13 }}>{lead.email}</span>
                    {lead.company && (
                      <span
                        data-testid="lead-company"
                        style={{
                          fontSize: 12,
                          color: 'rgba(255,255,255,0.72)',
                          padding: '2px 8px',
                          borderRadius: 6,
                          border: '1px solid rgba(255,255,255,0.14)',
                        }}
                      >
                        {lead.company}
                      </span>
                    )}
                    {lead.projectType && (
                      <span
                        style={{
                          fontSize: 11,
                          padding: '2px 8px',
                          borderRadius: 999,
                          background: 'rgba(255,255,255,0.08)',
                        }}
                      >
                        {lead.projectType}
                      </span>
                    )}
                  </div>
                  <div style={{ fontSize: 12, color: 'rgba(255,255,255,0.48)', marginTop: 4 }}>
                    Submitted {lead.createdAt.slice(0, 19).replace('T', ' ')} UTC
                  </div>
                </div>

                <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                  <select
                    aria-label={`Status for ${lead.name}`}
                    disabled={busy}
                    value={lead.status}
                    onChange={(e) => handleStatusChange(lead.id, e.target.value as LeadStatus)}
                    className="c-input"
                    style={{ width: 130, padding: '6px 10px', fontSize: 13 }}
                  >
                    {LEAD_STATUSES.map((st) => (
                      <option key={st} value={st} style={{ color: '#000' }}>
                        {st}
                      </option>
                    ))}
                  </select>

                  {canDelete && (
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(lead)}
                      style={{
                        padding: '6px 12px',
                        borderRadius: 999,
                        border: '1px solid rgba(239,68,68,0.4)',
                        background: 'transparent',
                        color: '#fca5a5',
                        fontSize: 12,
                        cursor: 'pointer',
                      }}
                    >
                      Delete
                    </button>
                  )}
                </div>
              </div>

              <div
                style={{
                  padding: 14,
                  borderRadius: 12,
                  background: 'rgba(255,255,255,0.03)',
                  color: 'rgba(255,255,255,0.84)',
                  fontSize: 14,
                  lineHeight: 1.65,
                  whiteSpace: 'pre-wrap',
                }}
              >
                {lead.message}
              </div>

              {/* Email Deliveries */}
              {lead.deliveries.length > 0 && (
                <div style={{ display: 'grid', gap: 6 }}>
                  <div className="label">Email Deliveries</div>
                  {lead.deliveries.map((del) => (
                    <div
                      key={del.id}
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        flexWrap: 'wrap',
                        gap: 8,
                        fontSize: 12,
                        padding: '8px 10px',
                        borderRadius: 8,
                        background: 'rgba(255,255,255,0.03)',
                      }}
                    >
                      <span>
                        <strong>{del.kind}</strong> → {del.recipientEmail} ·{' '}
                        <span
                          style={{
                            color: del.status === 'sent' ? '#86efac' : '#fca5a5',
                          }}
                        >
                          {del.status}
                        </span>{' '}
                        ({del.attempts} attempt{del.attempts === 1 ? '' : 's'})
                        {del.errorMessage ? ` — ${del.errorMessage}` : ''}
                      </span>
                      {del.status === 'failed' && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleRetryEmail(del.id)}
                          className="btn-secondary"
                          style={{ padding: '4px 10px', fontSize: 11 }}
                        >
                          Retry Send
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}

              {/* Internal Notes */}
              <div
                style={{
                  borderTop: '1px solid rgba(255,255,255,0.08)',
                  paddingTop: 12,
                  display: 'grid',
                  gap: 10,
                }}
              >
                <div className="label">Internal Notes ({lead.notes.length})</div>
                {lead.notes.map((n) => (
                  <div
                    key={n.id}
                    style={{
                      fontSize: 13,
                      padding: '8px 12px',
                      borderRadius: 8,
                      background: 'rgba(255,255,255,0.03)',
                    }}
                  >
                    <div style={{ color: 'rgba(255,255,255,0.5)', fontSize: 11, marginBottom: 4 }}>
                      {n.authorEmail} · {n.createdAt.slice(0, 16).replace('T', ' ')}
                    </div>
                    <div>{n.body}</div>
                  </div>
                ))}

                <form
                  onSubmit={(e) => handleAddNote(e, lead.id)}
                  style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}
                >
                  <input
                    aria-label={`Add note for ${lead.name}`}
                    value={noteDrafts[lead.id] ?? ''}
                    onChange={(e) =>
                      setNoteDrafts((prev) => ({ ...prev, [lead.id]: e.target.value }))
                    }
                    placeholder="Add internal note…"
                    className="c-input"
                    style={{ flex: 1, minWidth: 200, padding: '8px 12px', fontSize: 13 }}
                  />
                  <button
                    type="submit"
                    disabled={busy}
                    className="btn-secondary"
                    style={{ padding: '8px 14px', fontSize: 12 }}
                  >
                    Add Note
                  </button>
                </form>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            fontSize: 13,
          }}
        >
          <span style={{ color: 'rgba(255,255,255,0.55)' }}>
            Page {page} of {totalPages}
          </span>
          <div style={{ display: 'flex', gap: 8 }}>
            {page > 1 && (
              <Link
                href={`/admin/leads?status=${encodeURIComponent(statusFilter)}&q=${encodeURIComponent(queryFilter)}&page=${page - 1}`}
                className="btn-secondary"
                style={{ padding: '6px 14px', fontSize: 12 }}
              >
                Previous
              </Link>
            )}
            {page < totalPages && (
              <Link
                href={`/admin/leads?status=${encodeURIComponent(statusFilter)}&q=${encodeURIComponent(queryFilter)}&page=${page + 1}`}
                className="btn-secondary"
                style={{ padding: '6px 14px', fontSize: 12 }}
              >
                Next
              </Link>
            )}
          </div>
        </div>
      )}

      {confirmDelete && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Confirm lead deletion"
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
            style={{ maxWidth: 420, width: '100%', borderRadius: 20, padding: 24 }}
          >
            <h3 className="display" style={{ fontSize: '1.25rem', marginBottom: 10 }}>
              Delete Lead from {confirmDelete.name}?
            </h3>
            <p style={{ color: 'rgba(255,255,255,0.68)', fontSize: 14, marginBottom: 18 }}>
              This permanently removes the enquiry and its internal notes.
            </p>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
              <button
                type="button"
                onClick={() => setConfirmDelete(null)}
                className="btn-secondary"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={handleDelete}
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
                Confirm Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
