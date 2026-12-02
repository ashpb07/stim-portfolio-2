'use client'

import { useState, type FormEvent } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { PROCESS_STEP_ICONS, type ContentStatus, type ProcessStepIcon } from '@/db/schema'
import {
  deleteProcessStepAction,
  reorderProcessStepAction,
  saveProcessStepAction,
  setProcessStepStatusAction,
} from '@/app/admin/actions/process'
import ProcessStepIconView, { PROCESS_ICON_META } from '@/components/public/ProcessStepIconView'
import ProcessTimeline, { formatWeekRange } from '@/sections/ProcessTimeline'
import type { PublicProcessStep } from '@/lib/services/public-content'

export interface ProcessStepAdminRow {
  id: string
  title: string
  phaseLabel: string
  weekStart: number
  weekEnd: number
  icon: ProcessStepIcon
  sortOrder: number
  status: ContentStatus
}

interface ProcessAdminClientProps {
  steps: ProcessStepAdminRow[]
  sectionTitle: string
  sectionSubtitle: string
  canEditSettings: boolean
}

interface StepDraft {
  id: string
  title: string
  phaseLabel: string
  weekStart: number
  weekEnd: number
  icon: ProcessStepIcon
  status: ContentStatus
}

function emptyDraft(): StepDraft {
  return {
    id: '',
    title: '',
    phaseLabel: '',
    weekStart: 1,
    weekEnd: 2,
    icon: 'compass',
    status: 'draft',
  }
}

export default function ProcessAdminClient({
  steps,
  sectionTitle,
  sectionSubtitle,
  canEditSettings,
}: ProcessAdminClientProps) {
  const router = useRouter()
  const [form, setForm] = useState<StepDraft | null>(null)
  const [previewScope, setPreviewScope] = useState<'all' | 'published'>('all')
  const [busy, setBusy] = useState(false)
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null)
  const [confirmDelete, setConfirmDelete] = useState<ProcessStepAdminRow | null>(null)

  const validateClient = (draft: StepDraft): string | null => {
    const title = draft.title.trim()
    const phase = draft.phaseLabel.trim()
    if (title.length < 1 || title.length > 80) return 'Title must be 1 to 80 characters.'
    if (phase.length < 1 || phase.length > 24) return 'Phase label must be 1 to 24 characters.'
    if (draft.weekStart < 1 || draft.weekStart > 12) return 'Start week must be between 1 and 12.'
    if (draft.weekEnd < 1 || draft.weekEnd > 12) return 'End week must be between 1 and 12.'
    if (draft.weekStart > draft.weekEnd) {
      return 'End week must be greater than or equal to start week.'
    }
    if (!PROCESS_STEP_ICONS.includes(draft.icon)) return 'Choose a valid icon from the list.'
    return null
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (!form) return
    const clientErr = validateClient(form)
    if (clientErr) {
      setFeedback({ type: 'err', text: clientErr })
      return
    }

    setBusy(true)
    setFeedback(null)
    const res = await saveProcessStepAction({
      id: form.id || undefined,
      title: form.title,
      phaseLabel: form.phaseLabel,
      weekStart: form.weekStart,
      weekEnd: form.weekEnd,
      icon: form.icon,
      status: form.status,
    })
    setBusy(false)

    if (!res.ok) {
      setFeedback({ type: 'err', text: res.error })
      return
    }
    setForm(null)
    setFeedback({ type: 'ok', text: 'Timeline step saved.' })
    router.refresh()
  }

  const handleToggleStatus = async (step: ProcessStepAdminRow) => {
    setBusy(true)
    setFeedback(null)
    const next: ContentStatus = step.status === 'published' ? 'draft' : 'published'
    const res = await setProcessStepStatusAction(step.id, next)
    setBusy(false)
    if (!res.ok) {
      setFeedback({ type: 'err', text: res.error })
      return
    }
    setFeedback({ type: 'ok', text: `"${step.title}" set to ${next}.` })
    router.refresh()
  }

  const handleReorder = async (id: string, dir: 'up' | 'down') => {
    setBusy(true)
    const res = await reorderProcessStepAction(id, dir)
    setBusy(false)
    if (!res.ok) {
      setFeedback({ type: 'err', text: res.error })
      return
    }
    router.refresh()
  }

  const executeDelete = async () => {
    if (!confirmDelete) return
    setBusy(true)
    const res = await deleteProcessStepAction(confirmDelete.id)
    setBusy(false)
    if (!res.ok) {
      setFeedback({ type: 'err', text: res.error })
      return
    }
    setConfirmDelete(null)
    setFeedback({ type: 'ok', text: 'Timeline step deleted.' })
    router.refresh()
  }

  // Merge active unsaved form edits directly into the live preview
  const previewBase: PublicProcessStep[] = steps
    .map((s) => {
      if (form && form.id === s.id) {
        return {
          id: s.id,
          title: form.title.trim() || s.title,
          phaseLabel: form.phaseLabel.trim() || s.phaseLabel,
          weekStart: form.weekStart,
          weekEnd: Math.max(form.weekStart, form.weekEnd),
          icon: form.icon,
          status: form.status,
        }
      }
      return s
    })
    .concat(
      form && !form.id && (form.title.trim() || form.phaseLabel.trim())
        ? [
            {
              id: 'draft-preview',
              title: form.title.trim() || 'Untitled Step',
              phaseLabel: form.phaseLabel.trim() || 'Phase',
              weekStart: form.weekStart,
              weekEnd: Math.max(form.weekStart, form.weekEnd),
              icon: form.icon,
              status: form.status,
            } as ProcessStepAdminRow,
          ]
        : []
    )
    .filter((s) =>
      previewScope === 'published' ? (s as ProcessStepAdminRow).status === 'published' : true
    )
    .map(({ id, title, phaseLabel, weekStart, weekEnd, icon }) => ({
      id,
      title,
      phaseLabel,
      weekStart,
      weekEnd,
      icon,
    }))

  const publishedCount = steps.filter((s) => s.status === 'published').length

  return (
    <div style={{ display: 'grid', gap: 24 }}>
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
            Project Timeline
          </h1>
          <p style={{ color: 'rgba(255,255,255,0.58)', fontSize: 14 }}>
            Manage the &ldquo;{sectionTitle}&rdquo; steps shown directly below the Hero (
            {publishedCount} published of {steps.length}). Public section stays hidden until at
            least one step is published.
          </p>
        </div>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          {canEditSettings && (
            <Link href="/admin/settings" className="btn-secondary" style={{ fontSize: 13 }}>
              Edit Section Heading
            </Link>
          )}
          <button
            type="button"
            onClick={() => {
              setForm(emptyDraft())
              setFeedback(null)
            }}
            className="btn-primary"
          >
            + New Step
          </button>
        </div>
      </div>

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

      {form && (
        <form
          onSubmit={handleSubmit}
          className="glass-dark"
          style={{ borderRadius: 16, padding: 20, display: 'grid', gap: 14 }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <strong style={{ fontSize: 15 }}>
              {form.id ? 'Edit Timeline Step' : 'Create Timeline Step'}
            </strong>
            <span style={{ fontSize: 12, color: 'rgba(255,255,255,0.5)' }}>
              Weeks range from 1 to 12
            </span>
          </div>

          <div className="contact-row">
            <div>
              <label
                htmlFor="proc-title"
                className="label"
                style={{ display: 'block', marginBottom: 6 }}
              >
                Step Title (1–80 chars)
              </label>
              <input
                id="proc-title"
                required
                maxLength={80}
                placeholder="Discovery and Strategy"
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                className="c-input"
              />
            </div>
            <div>
              <label
                htmlFor="proc-phase"
                className="label"
                style={{ display: 'block', marginBottom: 6 }}
              >
                Phase Label (1–24 chars)
              </label>
              <input
                id="proc-phase"
                required
                maxLength={24}
                placeholder="Kick-Off"
                value={form.phaseLabel}
                onChange={(e) => setForm({ ...form, phaseLabel: e.target.value })}
                className="c-input"
              />
            </div>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
              gap: 12,
            }}
          >
            <div>
              <label
                htmlFor="proc-wstart"
                className="label"
                style={{ display: 'block', marginBottom: 6 }}
              >
                Week Start
              </label>
              <input
                id="proc-wstart"
                type="number"
                min={1}
                max={12}
                required
                value={form.weekStart}
                onChange={(e) =>
                  setForm({ ...form, weekStart: Math.max(1, Number(e.target.value) || 1) })
                }
                className="c-input"
              />
            </div>
            <div>
              <label
                htmlFor="proc-wend"
                className="label"
                style={{ display: 'block', marginBottom: 6 }}
              >
                Week End
              </label>
              <input
                id="proc-wend"
                type="number"
                min={1}
                max={12}
                required
                value={form.weekEnd}
                onChange={(e) =>
                  setForm({ ...form, weekEnd: Math.max(1, Number(e.target.value) || 1) })
                }
                className="c-input"
              />
            </div>
            <div>
              <label
                htmlFor="proc-icon"
                className="label"
                style={{ display: 'block', marginBottom: 6 }}
              >
                Icon
              </label>
              <select
                id="proc-icon"
                value={form.icon}
                onChange={(e) => setForm({ ...form, icon: e.target.value as ProcessStepIcon })}
                className="c-input"
              >
                {PROCESS_STEP_ICONS.map((iconKey) => (
                  <option key={iconKey} value={iconKey} style={{ color: '#000' }}>
                    {PROCESS_ICON_META[iconKey].label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label
                htmlFor="proc-status"
                className="label"
                style={{ display: 'block', marginBottom: 6 }}
              >
                Status
              </label>
              <select
                id="proc-status"
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value as ContentStatus })}
                className="c-input"
              >
                <option value="draft" style={{ color: '#000' }}>
                  Draft
                </option>
                <option value="published" style={{ color: '#000' }}>
                  Published
                </option>
              </select>
            </div>
          </div>

          <div style={{ display: 'flex', gap: 10 }}>
            <button type="submit" disabled={busy} className="btn-primary">
              {busy ? 'Saving…' : 'Save Step'}
            </button>
            <button
              type="button"
              onClick={() => {
                setForm(null)
                setFeedback(null)
              }}
              className="btn-secondary"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {/* Steps List */}
      <div style={{ display: 'grid', gap: 10 }}>
        {steps.length === 0 ? (
          <div
            className="glass-dark"
            style={{
              borderRadius: 14,
              padding: 28,
              textAlign: 'center',
              color: 'rgba(255,255,255,0.6)',
            }}
          >
            No timeline steps configured yet. Click &ldquo;+ New Step&rdquo; to add the first stage.
          </div>
        ) : (
          steps.map((step, idx) => (
            <div
              key={step.id}
              className="glass-dark"
              style={{
                borderRadius: 14,
                padding: 14,
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: 12,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 0 }}>
                <span
                  style={{
                    width: 36,
                    height: 36,
                    borderRadius: 10,
                    background: 'rgba(0,113,227,0.18)',
                    border: '1px solid rgba(0,113,227,0.35)',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: '#93c5fd',
                    flexShrink: 0,
                  }}
                >
                  <ProcessStepIconView icon={step.icon} size={17} />
                </span>
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    <strong>{step.title}</strong>
                    <span
                      style={{
                        fontSize: 11,
                        padding: '2px 8px',
                        borderRadius: 999,
                        textTransform: 'uppercase',
                        background:
                          step.status === 'published'
                            ? 'rgba(34,197,94,0.16)'
                            : 'rgba(245,158,11,0.16)',
                        color: step.status === 'published' ? '#86efac' : '#fcd34d',
                      }}
                    >
                      {step.status}
                    </span>
                  </div>
                  <div style={{ fontSize: 12, color: 'rgba(255,255,255,0.58)', marginTop: 2 }}>
                    {step.phaseLabel} · {formatWeekRange(step.weekStart, step.weekEnd)}
                  </div>
                </div>
              </div>

              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <button
                  type="button"
                  disabled={busy || idx === 0}
                  onClick={() => handleReorder(step.id, 'up')}
                  className="btn-secondary"
                  style={{ padding: '6px 10px', fontSize: 12 }}
                  aria-label={`Move ${step.title} up`}
                >
                  ↑
                </button>
                <button
                  type="button"
                  disabled={busy || idx === steps.length - 1}
                  onClick={() => handleReorder(step.id, 'down')}
                  className="btn-secondary"
                  style={{ padding: '6px 10px', fontSize: 12 }}
                  aria-label={`Move ${step.title} down`}
                >
                  ↓
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handleToggleStatus(step)}
                  className="btn-secondary"
                  style={{ padding: '6px 12px', fontSize: 12 }}
                >
                  {step.status === 'published' ? 'Unpublish' : 'Publish'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setForm({
                      id: step.id,
                      title: step.title,
                      phaseLabel: step.phaseLabel,
                      weekStart: step.weekStart,
                      weekEnd: step.weekEnd,
                      icon: step.icon,
                      status: step.status,
                    })
                    setFeedback(null)
                  }}
                  className="btn-primary"
                  style={{ padding: '6px 14px', fontSize: 12 }}
                >
                  Edit
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDelete(step)}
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
              </div>
            </div>
          ))
        )}
      </div>

      {/* Live Preview */}
      <div
        className="glass-dark"
        style={{
          borderRadius: 18,
          padding: 20,
          background: '#050608',
          border: '1px solid rgba(255,255,255,0.1)',
        }}
      >
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: 10,
            marginBottom: 8,
          }}
        >
          <div>
            <span className="label" style={{ display: 'block', marginBottom: 2 }}>
              Live Preview
            </span>
            <span style={{ fontSize: 12, color: 'rgba(255,255,255,0.52)' }}>
              Updates in real time as you edit or reorder steps.
            </span>
          </div>
          <div style={{ display: 'flex', gap: 6 }}>
            <button
              type="button"
              onClick={() => setPreviewScope('all')}
              style={{
                padding: '5px 12px',
                borderRadius: 999,
                border: '1px solid rgba(255,255,255,0.14)',
                background: previewScope === 'all' ? 'var(--accent)' : 'transparent',
                color: '#fff',
                fontSize: 12,
                cursor: 'pointer',
              }}
            >
              All Steps ({steps.length})
            </button>
            <button
              type="button"
              onClick={() => setPreviewScope('published')}
              style={{
                padding: '5px 12px',
                borderRadius: 999,
                border: '1px solid rgba(255,255,255,0.14)',
                background: previewScope === 'published' ? 'var(--accent)' : 'transparent',
                color: '#fff',
                fontSize: 12,
                cursor: 'pointer',
              }}
            >
              Public Only ({publishedCount})
            </button>
          </div>
        </div>

        {previewBase.length === 0 ? (
          <p
            style={{
              padding: '28px 16px',
              textAlign: 'center',
              color: 'rgba(255,255,255,0.5)',
              fontSize: 13,
            }}
          >
            {previewScope === 'published'
              ? 'No published steps yet — this section is currently hidden on the public home page.'
              : 'Add a step to preview the timeline.'}
          </p>
        ) : (
          <ProcessTimeline
            title={sectionTitle}
            subtitle={sectionSubtitle}
            steps={previewBase}
            previewMode
          />
        )}
      </div>

      {/* Delete Confirmation Modal */}
      {confirmDelete && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Confirm step deletion"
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
            <h3 className="display" style={{ fontSize: '1.2rem', marginBottom: 8 }}>
              Delete &ldquo;{confirmDelete.title}&rdquo;?
            </h3>
            <p style={{ color: 'rgba(255,255,255,0.65)', fontSize: 14, marginBottom: 18 }}>
              This permanently removes the step from the timeline.
            </p>
            <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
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
                onClick={executeDelete}
                style={{
                  padding: '9px 18px',
                  borderRadius: 999,
                  border: '1px solid rgba(239,68,68,0.5)',
                  background: 'rgba(239,68,68,0.85)',
                  color: '#fff',
                  fontSize: 13,
                  fontWeight: 600,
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
