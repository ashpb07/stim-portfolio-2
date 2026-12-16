'use client'

import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import Image from 'next/image'
import BracketLabel from '@/components/public/BracketLabel'
import { useLenisControl } from '@/components/public/MotionProvider'
import {
  START_PROJECT_STEPS,
  activateStartProjectStep,
  advanceStartProjectStep,
  buildProjectTypeOptions,
  computeProgressScale,
  getStepState,
  isStartProjectDraftDirty,
  resolveProjectTypeString,
  toggleProjectChip,
  type StartProjectDraft,
} from '@/lib/start-project/steps'
import { contactSubmissionSchema } from '@/lib/validation/leads'

export interface StartProjectDialogProps {
  open: boolean
  tagline: string
  serviceTitles: string[]
  draft: StartProjectDraft
  onDraftChange: (updater: (prev: StartProjectDraft) => StartProjectDraft) => void
  currentStep: number
  maxReachedStep: number
  onStepStateChange: (next: { currentStep: number; maxReachedStep: number }) => void
  submitted: boolean
  onSubmittedChange: (value: boolean) => void
  formToken: string
  onFormTokenChange: (token: string) => void
  triggerEl: HTMLElement | null
  onClose: () => void
  onDiscard: () => void
}

function getFocusableInContainer(container: HTMLElement): HTMLElement[] {
  const selector = [
    'a[href]',
    'button:not([disabled])',
    'input:not([disabled]):not([type="hidden"])',
    'textarea:not([disabled])',
    'select:not([disabled])',
    '[tabindex]:not([tabindex="-1"])',
  ].join(',')

  return Array.from(container.querySelectorAll<HTMLElement>(selector)).filter((el) => {
    if (el.closest('[inert]')) return false
    const style = window.getComputedStyle(el)
    return style.display !== 'none' && style.visibility !== 'hidden'
  })
}

export default function StartProjectDialog({
  open,
  tagline,
  serviceTitles,
  draft,
  onDraftChange,
  currentStep,
  maxReachedStep,
  onStepStateChange,
  submitted,
  onSubmittedChange,
  formToken,
  onFormTokenChange,
  triggerEl,
  onClose,
  onDiscard,
}: StartProjectDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const panelRef = useRef<HTMLDivElement>(null)
  const bodyRef = useRef<HTMLDivElement>(null)
  const stepRefs = useRef<Array<HTMLDivElement | null>>([])
  const firstFocusRefs = useRef<Array<HTMLElement | null>>([])
  const keepEditingRef = useRef<HTMLButtonElement>(null)
  const wasOpenRef = useRef(false)
  const [submitting, setSubmitting] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [confirmDiscard, setConfirmDiscard] = useState(false)

  const { stopScroll, startScroll } = useLenisControl()
  const { chips, hasServices } = useMemo(
    () => buildProjectTypeOptions(serviceTitles),
    [serviceTitles]
  )

  const restoreFocusToTrigger = useCallback(() => {
    const candidate = triggerEl
    if (
      candidate &&
      candidate.isConnected &&
      !candidate.closest('[inert]') &&
      !candidate.closest('[aria-hidden="true"]')
    ) {
      const rect = candidate.getBoundingClientRect()
      if (rect.width > 0 && rect.height > 0) {
        candidate.focus()
        return
      }
    }
    const fallback = document.querySelector<HTMLElement>(
      '#site-header .nav-start-btn, #site-header .nav-menu-btn'
    )
    fallback?.focus()
  }, [triggerEl])

  // Fetch a fresh signed timestamp token whenever the dialog opens
  useEffect(() => {
    if (!open) return undefined
    let active = true
    void (async () => {
      try {
        const res = await fetch('/api/contact', { cache: 'no-store' })
        if (!res.ok) return
        const json = (await res.json()) as { formToken?: string }
        if (active && json.formToken) {
          onFormTokenChange(json.formToken)
        }
      } catch {
        // Fallback fetch also happens on submit if needed
      }
    })()
    return () => {
      active = false
    }
  }, [open, onFormTokenChange])

  // Native showModal + background inert + scroll lock + Lenis stop/start + focus management
  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return undefined

    if (!open) {
      if (wasOpenRef.current) {
        wasOpenRef.current = false
        if (typeof dialog.close === 'function' && dialog.open) {
          dialog.close()
        } else {
          dialog.removeAttribute('open')
        }
        window.requestAnimationFrame(() => {
          restoreFocusToTrigger()
        })
      }
      return undefined
    }

    wasOpenRef.current = true

    if (typeof dialog.showModal === 'function') {
      if (!dialog.open) {
        dialog.showModal()
      }
    } else {
      dialog.setAttribute('open', '')
    }

    const html = document.documentElement
    const prevOverflow = html.style.overflow
    html.style.overflow = 'hidden'
    stopScroll()

    const inertTargets: HTMLElement[] = []
    for (const el of Array.from(
      document.querySelectorAll<HTMLElement>('header, main, footer, #site-nav-dialog')
    )) {
      if (dialog.contains(el) || el.contains(dialog)) continue
      if (!el.inert) {
        el.inert = true
        inertTargets.push(el)
      }
    }

    const focusRaf = window.requestAnimationFrame(() => {
      if (submitted) {
        panelRef.current
          ?.querySelector<HTMLElement>('.start-project-btn--next')
          ?.focus({ preventScroll: true })
        return
      }
      const target = firstFocusRefs.current[currentStep]
      if (target && !target.closest('[inert]')) {
        target.focus({ preventScroll: true })
      } else {
        panelRef.current?.querySelector<HTMLElement>('.start-project-close-btn')?.focus()
      }
    })

    return () => {
      window.cancelAnimationFrame(focusRaf)
      html.style.overflow = prevOverflow
      for (const el of inertTargets) {
        el.inert = false
      }
      startScroll()
      if (typeof dialog.close === 'function' && dialog.open) {
        dialog.close()
      } else {
        dialog.removeAttribute('open')
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- focus on open only; step focus handled explicitly on advance
  }, [open, stopScroll, startScroll])

  const requestClose = useCallback(
    (source: 'scrim' | 'button' | 'cancel' | 'escape' | 'done') => {
      if (submitting) return
      if (source === 'scrim' && !submitted && isStartProjectDraftDirty(draft)) {
        setConfirmDiscard(true)
        window.requestAnimationFrame(() => {
          keepEditingRef.current?.focus({ preventScroll: true })
        })
        return
      }
      setConfirmDiscard(false)
      setErrorMsg(null)
      onClose()
    },
    [draft, onClose, submitted, submitting]
  )

  const handlePanelKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Escape') {
      event.preventDefault()
      event.stopPropagation()
      requestClose('escape')
      return
    }
    if (event.key !== 'Tab' || !panelRef.current) return

    const focusables = getFocusableInContainer(panelRef.current)
    if (focusables.length === 0) return

    const first = focusables[0]!
    const last = focusables[focusables.length - 1]!
    const active = document.activeElement as HTMLElement | null

    if (event.shiftKey) {
      if (!active || active === first || !panelRef.current.contains(active)) {
        event.preventDefault()
        last.focus()
      }
    } else if (active === last || !panelRef.current.contains(active)) {
      event.preventDefault()
      first.focus()
    }
  }

  const focusStep = (stepIndex: number) => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches

    window.requestAnimationFrame(() => {
      const container = stepRefs.current[stepIndex]
      if (container && typeof container.scrollIntoView === 'function') {
        container.scrollIntoView({
          behavior: prefersReduced ? 'auto' : 'smooth',
          block: 'nearest',
        })
      }
      const focusEl = firstFocusRefs.current[stepIndex]
      focusEl?.focus({ preventScroll: true })
    })
  }

  const handleSubmit = async () => {
    setErrorMsg(null)
    const projectTypeValue = resolveProjectTypeString(draft, hasServices)
    const tokenToUse = formToken || 'pending-token'

    const parsed = contactSubmissionSchema.safeParse({
      name: draft.name,
      email: draft.email,
      company: draft.company,
      projectType: projectTypeValue,
      message: draft.message,
      website: draft.website,
      formToken: tokenToUse,
    })

    if (!parsed.success) {
      setErrorMsg(
        parsed.error.issues[0]?.message ?? 'Please fill in your name, email address, and message.'
      )
      return
    }

    setSubmitting(true)
    try {
      let activeToken = formToken
      if (!activeToken) {
        const tokRes = await fetch('/api/contact', { cache: 'no-store' })
        const tokJson = (await tokRes.json()) as { formToken?: string }
        activeToken = tokJson.formToken || ''
        onFormTokenChange(activeToken)
      }

      const res = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: parsed.data.name,
          email: parsed.data.email,
          company: parsed.data.company,
          projectType: parsed.data.projectType,
          message: parsed.data.message,
          website: parsed.data.website,
          formToken: activeToken,
        }),
      })

      const json = (await res.json()) as { ok?: boolean; error?: string }
      if (!res.ok || !json.ok) {
        setErrorMsg(json.error || 'Could not submit your enquiry. Please try again.')
        return
      }

      onSubmittedChange(true)
    } catch {
      setErrorMsg('Network error submitting your enquiry. Please try again.')
    } finally {
      setSubmitting(false)
    }
  }

  const handleNextOrSubmit = () => {
    if (submitting) return
    setConfirmDiscard(false)
    const result = advanceStartProjectStep({ currentStep, maxReachedStep }, draft, hasServices)

    if (!result.ok) {
      setErrorMsg(result.error)
      firstFocusRefs.current[currentStep]?.focus({ preventScroll: true })
      return
    }

    setErrorMsg(null)
    if (result.readyToSubmit) {
      void handleSubmit()
      return
    }

    onStepStateChange({
      currentStep: result.currentStep,
      maxReachedStep: result.maxReachedStep,
    })
    focusStep(result.currentStep)
  }

  const handleInputEnter = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key !== 'Enter') return
    event.preventDefault()
    handleNextOrSubmit()
  }

  const handleStepActivate = (index: number) => {
    if (index > maxReachedStep || index === currentStep) return
    setErrorMsg(null)
    onStepStateChange(activateStartProjectStep({ currentStep, maxReachedStep }, index))
  }

  const progressScale = submitted ? 1 : computeProgressScale(currentStep)

  return (
    <dialog
      ref={dialogRef}
      aria-modal="true"
      aria-labelledby="start-project-dialog-title"
      className="start-project-dialog"
      data-open={open ? 'true' : 'false'}
      onCancel={(e) => {
        e.preventDefault()
        requestClose('escape')
      }}
    >
      <div
        className="start-project-scrim"
        aria-hidden="true"
        onClick={() => requestClose('scrim')}
      />

      <div
        ref={panelRef}
        className="start-project-panel"
        onKeyDown={handlePanelKeyDown}
        role="document"
      >
        <h2 id="start-project-dialog-title" className="sr-only">
          Start a Project
        </h2>

        <div className="start-project-header">
          <span className="start-project-logo-tile" aria-hidden="true">
            <Image
              src="/brand/generated/icon-64.png"
              alt=""
              width={24}
              height={24}
              unoptimized
              className="start-project-logo-img"
            />
          </span>

          <BracketLabel as="span" text={tagline} className="start-project-tagline" />

          <button
            type="button"
            aria-label="Close"
            className="start-project-close-btn"
            disabled={submitting}
            onClick={() => requestClose('button')}
          >
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              aria-hidden="true"
            >
              <path d="M18 6 6 18" />
              <path d="m6 6 12 12" />
            </svg>
          </button>

          <div className="start-project-progress-track" aria-hidden="true">
            <div
              className="start-project-progress-bar"
              style={{ transform: `scaleX(${progressScale})` }}
            />
          </div>
        </div>

        <div ref={bodyRef} className="start-project-body">
          {submitted ? (
            <div
              className="start-project-success"
              role="status"
              aria-live="polite"
              aria-atomic="true"
            >
              <p className="start-project-success-title">
                Thank you — your enquiry has been saved and our team has been notified.
              </p>
            </div>
          ) : (
            <form
              className="start-project-form"
              noValidate
              onSubmit={(e) => {
                e.preventDefault()
                handleNextOrSubmit()
              }}
            >
              {/* Hidden honeypot field */}
              <div
                aria-hidden="true"
                style={{
                  position: 'absolute',
                  left: '-9999px',
                  width: 1,
                  height: 1,
                  overflow: 'hidden',
                }}
              >
                <label htmlFor="sp-website">Website</label>
                <input
                  id="sp-website"
                  name="website"
                  type="text"
                  tabIndex={-1}
                  autoComplete="off"
                  value={draft.website}
                  onChange={(e) => onDraftChange((prev) => ({ ...prev, website: e.target.value }))}
                />
              </div>

              {/* Step 1: Project Type */}
              <div
                ref={(el) => {
                  stepRefs.current[0] = el
                }}
                className="start-project-step"
                data-step-index={0}
                data-step-state={getStepState(0, currentStep, maxReachedStep)}
                inert={getStepState(0, currentStep, maxReachedStep) === 'upcoming'}
                onClick={() => handleStepActivate(0)}
                onFocusCapture={() => handleStepActivate(0)}
              >
                <span id="sp-step-0-label" className="start-project-question">
                  {START_PROJECT_STEPS[0].label}
                </span>

                <div role="group" aria-labelledby="sp-step-0-label" className="start-project-chips">
                  {chips.map((chip, chipIdx) => {
                    const selected = draft.selectedChips.includes(chip)
                    return (
                      <button
                        key={chip}
                        ref={
                          chipIdx === 0
                            ? (el) => {
                                firstFocusRefs.current[0] = el
                              }
                            : undefined
                        }
                        type="button"
                        aria-pressed={selected}
                        className="start-project-chip"
                        data-selected={selected ? 'true' : 'false'}
                        onClick={() => {
                          setErrorMsg(null)
                          onDraftChange((prev) => ({
                            ...prev,
                            selectedChips: toggleProjectChip(prev.selectedChips, chip, chips),
                          }))
                        }}
                      >
                        {chip}
                      </button>
                    )
                  })}
                </div>

                {!hasServices && (
                  <div className="start-project-other-wrap">
                    <label htmlFor="sp-project-other" className="sr-only">
                      Project type
                    </label>
                    <input
                      id="sp-project-other"
                      type="text"
                      placeholder="Web design, app, branding…"
                      value={draft.customProjectType}
                      onKeyDown={handleInputEnter}
                      onChange={(e) => {
                        setErrorMsg(null)
                        onDraftChange((prev) => ({ ...prev, customProjectType: e.target.value }))
                      }}
                      className="start-project-input"
                    />
                  </div>
                )}
              </div>

              {/* Step 2: Name */}
              <div
                ref={(el) => {
                  stepRefs.current[1] = el
                }}
                className="start-project-step"
                data-step-index={1}
                data-step-state={getStepState(1, currentStep, maxReachedStep)}
                inert={getStepState(1, currentStep, maxReachedStep) === 'upcoming'}
                onClick={() => handleStepActivate(1)}
                onFocusCapture={() => handleStepActivate(1)}
              >
                <label htmlFor="sp-name" className="start-project-question">
                  {START_PROJECT_STEPS[1].label}
                </label>
                <input
                  ref={(el) => {
                    firstFocusRefs.current[1] = el
                  }}
                  id="sp-name"
                  name="name"
                  type="text"
                  autoComplete="name"
                  required
                  placeholder="Your name"
                  value={draft.name}
                  onKeyDown={handleInputEnter}
                  onChange={(e) => {
                    setErrorMsg(null)
                    onDraftChange((prev) => ({ ...prev, name: e.target.value }))
                  }}
                  className="start-project-input"
                />
              </div>

              {/* Step 3: Email */}
              <div
                ref={(el) => {
                  stepRefs.current[2] = el
                }}
                className="start-project-step"
                data-step-index={2}
                data-step-state={getStepState(2, currentStep, maxReachedStep)}
                inert={getStepState(2, currentStep, maxReachedStep) === 'upcoming'}
                onClick={() => handleStepActivate(2)}
                onFocusCapture={() => handleStepActivate(2)}
              >
                <label htmlFor="sp-email" className="start-project-question">
                  {START_PROJECT_STEPS[2].label}
                </label>
                <input
                  ref={(el) => {
                    firstFocusRefs.current[2] = el
                  }}
                  id="sp-email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  required
                  placeholder="hello@yourco.com"
                  value={draft.email}
                  onKeyDown={handleInputEnter}
                  onChange={(e) => {
                    setErrorMsg(null)
                    onDraftChange((prev) => ({ ...prev, email: e.target.value }))
                  }}
                  className="start-project-input"
                />
              </div>

              {/* Step 4: Company (optional) */}
              <div
                ref={(el) => {
                  stepRefs.current[3] = el
                }}
                className="start-project-step"
                data-step-index={3}
                data-step-state={getStepState(3, currentStep, maxReachedStep)}
                inert={getStepState(3, currentStep, maxReachedStep) === 'upcoming'}
                onClick={() => handleStepActivate(3)}
                onFocusCapture={() => handleStepActivate(3)}
              >
                <label htmlFor="sp-company" className="start-project-question">
                  {START_PROJECT_STEPS[3].label}{' '}
                  <span className="start-project-optional">(optional)</span>
                </label>
                <input
                  ref={(el) => {
                    firstFocusRefs.current[3] = el
                  }}
                  id="sp-company"
                  name="company"
                  type="text"
                  autoComplete="organization"
                  placeholder="Company name"
                  value={draft.company}
                  onKeyDown={handleInputEnter}
                  onChange={(e) => {
                    setErrorMsg(null)
                    onDraftChange((prev) => ({ ...prev, company: e.target.value }))
                  }}
                  className="start-project-input"
                />
              </div>

              {/* Step 5: Message */}
              <div
                ref={(el) => {
                  stepRefs.current[4] = el
                }}
                className="start-project-step"
                data-step-index={4}
                data-step-state={getStepState(4, currentStep, maxReachedStep)}
                inert={getStepState(4, currentStep, maxReachedStep) === 'upcoming'}
                onClick={() => handleStepActivate(4)}
                onFocusCapture={() => handleStepActivate(4)}
              >
                <label htmlFor="sp-message" className="start-project-question">
                  {START_PROJECT_STEPS[4].label}
                </label>
                <textarea
                  ref={(el) => {
                    firstFocusRefs.current[4] = el
                  }}
                  id="sp-message"
                  name="message"
                  required
                  rows={4}
                  placeholder="Tell us about your project, goals, and timeline…"
                  value={draft.message}
                  onChange={(e) => {
                    setErrorMsg(null)
                    onDraftChange((prev) => ({ ...prev, message: e.target.value }))
                  }}
                  className="start-project-input start-project-textarea"
                />
              </div>
            </form>
          )}
        </div>

        {(errorMsg || confirmDiscard) && (
          <div className="start-project-banners">
            {errorMsg && (
              <p role="alert" aria-live="polite" aria-atomic="true" className="start-project-error">
                {errorMsg}
              </p>
            )}

            {confirmDiscard && (
              <div
                role="alertdialog"
                aria-label="Discard draft"
                className="start-project-discard-bar"
              >
                <span className="start-project-discard-text">
                  Discard what you typed and close?
                </span>
                <div className="start-project-discard-actions">
                  <button
                    ref={keepEditingRef}
                    type="button"
                    className="start-project-discard-btn"
                    onClick={() => setConfirmDiscard(false)}
                  >
                    Keep Editing
                  </button>
                  <button
                    type="button"
                    className="start-project-discard-btn start-project-discard-btn--danger"
                    onClick={() => {
                      setConfirmDiscard(false)
                      onDiscard()
                    }}
                  >
                    Discard
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        <div className="start-project-footer">
          {submitted ? (
            <button
              type="button"
              className="start-project-btn start-project-btn--next start-project-btn--full"
              onClick={() => requestClose('done')}
            >
              CLOSE
            </button>
          ) : (
            <>
              <button
                type="button"
                className="start-project-btn start-project-btn--cancel"
                disabled={submitting}
                onClick={() => requestClose('cancel')}
              >
                CANCEL
              </button>
              <button
                type="button"
                className="start-project-btn start-project-btn--next"
                disabled={submitting}
                onClick={handleNextOrSubmit}
              >
                {submitting
                  ? 'SENDING…'
                  : currentStep === START_PROJECT_STEPS.length - 1
                    ? 'SEND'
                    : 'NEXT'}
              </button>
            </>
          )}
        </div>
      </div>
    </dialog>
  )
}
