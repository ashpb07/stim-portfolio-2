'use client'

import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import ProcessStepIconView from '@/components/public/ProcessStepIconView'
import type { PublicProcessStep } from '@/lib/services/public-content'

export interface ProcessColumnHeader {
  week: number
  label: string
}

export function computeProcessGridMeta(steps: PublicProcessStep[]): {
  totalWeeks: number
  columns: ProcessColumnHeader[]
} {
  const maxWeek = steps.reduce((acc, step) => Math.max(acc, step.weekEnd), 8)
  const totalWeeks = Math.min(12, Math.max(8, maxWeek))
  const columns: ProcessColumnHeader[] = Array.from({ length: totalWeeks }, (_, idx) => {
    const week = idx + 1
    return {
      week,
      label: week === 1 ? 'Start' : `Week ${week}`,
    }
  })
  return { totalWeeks, columns }
}

export function formatWeekRange(weekStart: number, weekEnd: number): string {
  return weekStart === weekEnd ? `Week ${weekStart}` : `Week ${weekStart}–${weekEnd}`
}

interface ProcessTimelineProps {
  title?: string
  subtitle?: string
  steps: PublicProcessStep[]
  previewMode?: boolean
}

export default function ProcessTimeline({
  title = 'How the work gets done',
  subtitle = '',
  steps,
  previewMode = false,
}: ProcessTimelineProps) {
  const sectionRef = useRef<HTMLElement>(null)
  const [inView, setInView] = useState(previewMode)
  const prefersReduced = useReducedMotion()

  useEffect(() => {
    if (previewMode || prefersReduced || steps.length === 0) return
    const el = sectionRef.current
    if (!el || typeof IntersectionObserver === 'undefined') {
      const id = window.requestAnimationFrame(() => setInView(true))
      return () => window.cancelAnimationFrame(id)
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setInView(true)
          observer.disconnect()
        }
      },
      { rootMargin: '0px 0px -80px 0px', threshold: 0.1 }
    )
    observer.observe(el)
    return () => observer.disconnect()
  }, [previewMode, prefersReduced, steps.length])

  if (steps.length === 0) {
    return null
  }

  const revealed = previewMode || Boolean(prefersReduced) || inView
  const { totalWeeks, columns } = computeProcessGridMeta(steps)
  const trimmedSubtitle = subtitle.trim()

  return (
    <section
      ref={sectionRef}
      id={previewMode ? undefined : 'process'}
      className="process-section"
      data-process-revealed={revealed ? 'true' : 'false'}
      aria-labelledby={previewMode ? 'process-preview-heading' : 'process-heading'}
      style={
        previewMode
          ? {
              padding: '24px 0 8px',
            }
          : undefined
      }
    >
      <div style={{ maxWidth: 1120, margin: '0 auto' }}>
        <div className="process-header">
          <h2
            id={previewMode ? 'process-preview-heading' : 'process-heading'}
            className="display process-title"
          >
            {title}
          </h2>
          {trimmedSubtitle && <p className="process-subtitle">{trimmedSubtitle}</p>}
        </div>

        {/* Desktop column header row aligned with vertical week grid */}
        <div
          className="process-week-headers"
          aria-hidden="true"
          style={{ '--process-cols': totalWeeks } as CSSProperties}
        >
          {columns.map((col) => (
            <span key={col.week} className="process-week-col-label">
              {col.label}
            </span>
          ))}
        </div>

        <div className="process-board">
          {/* Faint vertical + horizontal grid backdrop */}
          <div
            className="process-grid-lines"
            aria-hidden="true"
            style={{ '--process-cols': totalWeeks } as CSSProperties}
          >
            {columns.map((col) => (
              <div key={col.week} className="process-grid-col-line" />
            ))}
          </div>

          <ol
            className="process-steps-list"
            style={{ '--process-cols': totalWeeks } as CSSProperties}
          >
            {steps.map((step, idx) => {
              const phaseIndex = idx % 5
              const weekLabel = formatWeekRange(step.weekStart, step.weekEnd)
              const startCol = Math.max(1, Math.min(totalWeeks, step.weekStart))
              const endCol = Math.max(startCol + 1, Math.min(totalWeeks + 1, step.weekEnd + 1))

              return (
                <li
                  key={step.id}
                  className="process-step-item"
                  data-phase={phaseIndex}
                  data-week-start={step.weekStart}
                  data-week-end={step.weekEnd}
                  style={
                    {
                      '--week-start': startCol,
                      '--week-end': endCol,
                      '--step-row': idx + 1,
                    } as CSSProperties
                  }
                >
                  <div className="process-step-meta">
                    <span className="process-phase-pill">{step.phaseLabel}</span>
                    <span className="process-week-label">{weekLabel}</span>
                  </div>

                  <div className="process-card-slot">
                    {/* Reserved empty outline / skeleton footprint (zero layout shift) */}
                    <div
                      className="process-card-skeleton"
                      aria-hidden="true"
                      style={{
                        opacity: revealed ? 0 : 1,
                        transitionDelay:
                          revealed && !previewMode && !prefersReduced ? `${idx * 250}ms` : '0ms',
                      }}
                    />

                    <motion.div
                      className="process-card-fill"
                      initial={previewMode || prefersReduced ? false : { opacity: 0, y: 12 }}
                      animate={revealed ? { opacity: 1, y: 0 } : { opacity: 0, y: 12 }}
                      transition={
                        previewMode || prefersReduced
                          ? { duration: 0 }
                          : {
                              duration: 0.48,
                              delay: idx * 0.25,
                              ease: [0.22, 1, 0.36, 1],
                            }
                      }
                    >
                      <span className="process-dot process-dot-tl" aria-hidden="true" />
                      <span className="process-dot process-dot-tr" aria-hidden="true" />

                      <span className="process-icon-tile" aria-hidden="true">
                        <ProcessStepIconView icon={step.icon} size={18} />
                      </span>

                      <span className="process-step-title">{step.title}</span>
                    </motion.div>
                  </div>
                </li>
              )
            })}
          </ol>
        </div>
      </div>
    </section>
  )
}
