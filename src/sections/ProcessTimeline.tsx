'use client'

import { memo, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import {
  cubicBezier,
  motion,
  useMotionValue,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
  type MotionValue,
} from 'framer-motion'
import ProcessStepIconView from '@/components/public/ProcessStepIconView'
import { LENIS_LERP } from '@/components/public/MotionProvider'
import SectionHeading from '@/components/public/SectionHeading'
import ScrollRevealText, {
  DIM_OPACITY,
  ICON_POP_WINDOW,
  WORD_OVERLAP,
} from '@/components/ui/ScrollRevealText'
import { INLINE_REVEAL_ICONS } from '@/components/ui/inline-icons'
import type { PublicProcessStep } from '@/lib/services/public-content'

/** Pinned scroll track height on desktop (vh, within 200–300vh band) — tunable */
export const SCROLL_TRACK_VH = 280
/** Fraction of scroll held at 100% revealed at the end of the track — tunable */
export const HOLD_END = 0.08
/** Spring smoothing configuration applied to raw scroll progress — tunable */
export const SPRING = { stiffness: 90, damping: 28, mass: 0.6, restDelta: 0.0005 }
/** Overlap ratio between consecutive timeline groups (~40%) — tunable */
export const GROUP_OVERLAP = 0.4

/** Backwards-compatible aliases & re-exports for related tunable constants */
export const PROCESS_SCROLL_TRACK_DESKTOP_VH = SCROLL_TRACK_VH
export const PROCESS_END_HOLD_FRACTION = HOLD_END
export { DIM_OPACITY, WORD_OVERLAP, LENIS_LERP }

const CALM_EASE = cubicBezier(0.25, 0.1, 0.25, 1)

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

export function computeGroupWindows(
  groupCount: number,
  activeBudget: number,
  overlap = GROUP_OVERLAP
): Array<{ start: number; end: number }> {
  if (groupCount <= 0) return []
  if (groupCount === 1) return [{ start: 0, end: activeBudget }]
  const safeOverlap = Math.max(0, Math.min(0.85, overlap))
  const windowWidth = activeBudget / (1 + (groupCount - 1) * (1 - safeOverlap))
  const stride = windowWidth * (1 - safeOverlap)
  return Array.from({ length: groupCount }, (_, i) => {
    const start = i * stride
    return {
      start,
      end: Math.min(activeBudget, start + windowWidth),
    }
  })
}

export function formatWeekRange(weekStart: number, weekEnd: number): string {
  return weekStart === weekEnd ? `Week ${weekStart}` : `Week ${weekStart}–${weekEnd}`
}

export function formatProcessHeading(rawTitle: string): string {
  return rawTitle
    .replace(/\{[a-z0-9_-]+\}/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

export function formatStepTitleWithIcon(rawTitle: string, iconToken: string): string {
  if (/\{[a-z0-9_-]+\}/i.test(rawTitle)) return rawTitle
  return `${rawTitle} {${iconToken}}`
}

interface ProcessStepCardProps {
  step: PublicProcessStep
  index: number
  totalWeeks: number
  trackProgress: MotionValue<number>
  segStart: number
  segEnd: number
  isMobile: boolean
  instantReveal: boolean
}

const ProcessStepCard = memo(function ProcessStepCard({
  step,
  index,
  totalWeeks,
  trackProgress,
  segStart,
  segEnd,
  isMobile,
  instantReveal,
}: ProcessStepCardProps) {
  const itemRef = useRef<HTMLLIElement>(null)
  const { scrollYProgress: mobileRawProgress } = useScroll({
    target: itemRef,
    offset: ['start 88%', 'start 45%'],
  })
  const mobileSmoothProgress = useSpring(mobileRawProgress, SPRING)

  const activeStepProgress = isMobile ? mobileSmoothProgress : trackProgress
  const localStart = isMobile ? 0 : segStart
  const localEnd = isMobile ? 1 : segEnd

  const phaseIndex = index % 5
  const weekLabel = formatWeekRange(step.weekStart, step.weekEnd)
  const startCol = Math.max(1, Math.min(totalWeeks, step.weekStart))
  const endCol = Math.max(startCol + 1, Math.min(totalWeeks + 1, step.weekEnd + 1))

  // Long overlapping sub-windows within each step card (~40% overlap)
  const segSpan = Math.max(0.001, localEnd - localStart)
  const pillEnd = localStart + segSpan * 0.52
  const weekStartThreshold = localStart + segSpan * 0.16
  const weekEndThreshold = localStart + segSpan * 0.68
  const cardStart = localStart + segSpan * 0.28
  const cardEnd = localEnd

  const iconWindow = Math.max(0.005, Math.min(ICON_POP_WINDOW, (cardEnd - cardStart) * 0.4))
  const tilePopStart = cardStart
  const tilePopEnd = Math.min(cardEnd, cardStart + iconWindow)

  // Card starts as empty outline (0) and smoothly fills with glowing gradient (1) when reached
  const cardSurfaceOpacity = useTransform(activeStepProgress, [cardStart, cardEnd], [0, 1], {
    ease: CALM_EASE,
  })
  const tileOpacity = useTransform(activeStepProgress, [tilePopStart, tilePopEnd], [0, 1], {
    ease: CALM_EASE,
  })
  const tileScale = useTransform(activeStepProgress, [tilePopStart, tilePopEnd], [0.7, 1], {
    ease: CALM_EASE,
  })

  const decoratedTitle = useMemo(
    () => formatStepTitleWithIcon(step.title, step.icon),
    [step.title, step.icon]
  )

  const itemStyle = useMemo(
    () =>
      ({
        '--week-start': startCol,
        '--week-end': endCol,
        '--step-row': index + 1,
      }) as CSSProperties,
    [startCol, endCol, index]
  )

  return (
    <li
      ref={itemRef}
      className="process-step-item"
      data-phase={phaseIndex}
      data-week-start={step.weekStart}
      data-week-end={step.weekEnd}
      style={itemStyle}
    >
      <div className="process-step-meta">
        <span className="process-phase-pill">
          <ScrollRevealText
            text={step.phaseLabel}
            progress={activeStepProgress}
            start={localStart}
            end={pillEnd}
            dimOpacity={DIM_OPACITY}
            wordOverlap={WORD_OVERLAP}
            reducedMotion={instantReveal}
          />
        </span>
        <span className="process-week-label">
          <ScrollRevealText
            text={weekLabel}
            progress={activeStepProgress}
            start={weekStartThreshold}
            end={weekEndThreshold}
            dimOpacity={DIM_OPACITY}
            wordOverlap={WORD_OVERLAP}
            reducedMotion={instantReveal}
          />
        </span>
      </div>

      <div className="process-card-slot">
        <div className="process-card-fill">
          <motion.div
            className="process-card-surface"
            aria-hidden="true"
            style={{ opacity: instantReveal ? 1 : cardSurfaceOpacity, willChange: 'opacity' }}
          />

          <span className="process-dot process-dot-tl" aria-hidden="true" />
          <span className="process-dot process-dot-tr" aria-hidden="true" />

          <motion.span
            className="process-icon-tile"
            aria-hidden="true"
            style={
              instantReveal
                ? { opacity: 1, scale: 1 }
                : {
                    opacity: tileOpacity,
                    scale: tileScale,
                    willChange: 'transform, opacity',
                  }
            }
          >
            <ProcessStepIconView icon={step.icon} size={18} />
          </motion.span>

          <span className="process-step-title">
            <ScrollRevealText
              text={decoratedTitle}
              progress={activeStepProgress}
              start={cardStart}
              end={cardEnd}
              icons={INLINE_REVEAL_ICONS}
              dimOpacity={DIM_OPACITY}
              wordOverlap={WORD_OVERLAP}
              reducedMotion={instantReveal}
            />
          </span>
        </div>
      </div>
    </li>
  )
})

interface ProcessTimelineProps {
  eyebrow?: string
  title?: string
  subtitle?: string
  steps: PublicProcessStep[]
  previewMode?: boolean
}

function ProcessTimelineTrack({
  eyebrow = 'Our Process',
  title = 'How the work gets done',
  subtitle = '',
  steps,
  previewMode = false,
}: ProcessTimelineProps) {
  const trackRef = useRef<HTMLElement>(null)
  const headerRef = useRef<HTMLDivElement>(null)
  const prefersReduced = useReducedMotion()
  const [isMobile, setIsMobile] = useState(false)

  useEffect(() => {
    if (previewMode || typeof window === 'undefined') return undefined
    const mq = window.matchMedia('(max-width: 767px)')
    const sync = () => setIsMobile(mq.matches)
    sync()
    mq.addEventListener('change', sync)
    return () => mq.removeEventListener('change', sync)
  }, [previewMode])

  const instantReveal = Boolean(previewMode || prefersReduced)

  const { scrollYProgress: trackRawProgress } = useScroll({
    target: trackRef,
    offset: ['start start', 'end end'],
  })
  const smoothTrackProgress = useSpring(trackRawProgress, SPRING)

  const { scrollYProgress: mobileHeaderRawProgress } = useScroll({
    target: headerRef,
    offset: ['start 88%', 'start 45%'],
  })
  const smoothMobileHeaderProgress = useSpring(mobileHeaderRawProgress, SPRING)

  const staticProgress = useMotionValue(1)
  const activeTrackProgress = instantReveal ? staticProgress : smoothTrackProgress
  const headerProgress = instantReveal
    ? staticProgress
    : isMobile
      ? smoothMobileHeaderProgress
      : smoothTrackProgress

  const { totalWeeks, columns } = useMemo(() => computeProcessGridMeta(steps), [steps])
  const trimmedSubtitle = subtitle.trim()
  const decoratedHeading = useMemo(() => formatProcessHeading(title), [title])

  const groupWindows = useMemo(
    () => computeGroupWindows(2 + steps.length, 1 - HOLD_END, GROUP_OVERLAP),
    [steps.length]
  )
  const titleWindow = useMemo(() => groupWindows[0] ?? { start: 0, end: 0.2 }, [groupWindows])
  const colsWindow = useMemo(() => groupWindows[1] ?? { start: 0.12, end: 0.32 }, [groupWindows])

  const colWindows = useMemo(
    () =>
      columns.map((_, idx) => {
        const span = Math.max(0.001, colsWindow.end - colsWindow.start)
        const overlap = 0.45
        const win = span / (1 + Math.max(0, columns.length - 1) * (1 - overlap))
        const stride = win * (1 - overlap)
        const cStart = colsWindow.start + stride * idx
        return {
          start: cStart,
          end: Math.min(colsWindow.end, cStart + win),
        }
      }),
    [columns, colsWindow]
  )

  const trackStyle = useMemo(
    () =>
      previewMode
        ? ({ padding: '24px 0 8px' } as CSSProperties)
        : ({
            '--process-track-desktop': `${SCROLL_TRACK_VH}vh`,
          } as CSSProperties),
    [previewMode]
  )

  const headerStart = isMobile ? 0 : titleWindow.start
  const headerEnd = isMobile ? 1 : titleWindow.end
  const headerSpan = headerEnd - headerStart
  const scrollMode = instantReveal ? 'instant' : isMobile ? 'mobile-flow' : 'sticky'

  return (
    <section
      ref={trackRef}
      id={previewMode ? undefined : 'process'}
      data-nav-theme={previewMode ? undefined : 'dark'}
      className={previewMode || instantReveal ? 'process-section' : 'process-section process-track'}
      data-process-scroll={scrollMode}
      aria-labelledby={previewMode ? 'process-preview-heading' : 'process-heading'}
      style={trackStyle}
    >
      <div className={previewMode || instantReveal ? 'process-static-frame' : 'process-sticky'}>
        <div className="process-inner">
          <div ref={headerRef} className="process-header">
            <SectionHeading
              id={previewMode ? 'process-preview-heading' : 'process-heading'}
              eyebrow={eyebrow}
              title={
                <ScrollRevealText
                  text={decoratedHeading}
                  progress={headerProgress}
                  start={headerStart}
                  end={trimmedSubtitle ? headerStart + headerSpan * 0.72 : headerEnd}
                  dimOpacity={0.36}
                  wordOverlap={WORD_OVERLAP}
                  reducedMotion={instantReveal}
                />
              }
              subtitle={
                trimmedSubtitle ? (
                  <ScrollRevealText
                    text={trimmedSubtitle}
                    progress={headerProgress}
                    start={headerStart + headerSpan * 0.42}
                    end={headerEnd}
                    dimOpacity={0.48}
                    wordOverlap={WORD_OVERLAP}
                    reducedMotion={instantReveal}
                  />
                ) : undefined
              }
              tone="dark"
              titleClassName="process-title"
              subtitleClassName="process-subtitle"
            />
          </div>

          {/* Desktop column header row aligned with vertical week grid */}
          <div
            className="process-week-headers"
            aria-hidden="true"
            style={{ '--process-cols': totalWeeks } as CSSProperties}
          >
            {columns.map((col, idx) => {
              const win = colWindows[idx] ?? colsWindow
              return (
                <span key={col.week} className="process-week-col-label">
                  <ScrollRevealText
                    text={col.label}
                    progress={activeTrackProgress}
                    start={win.start}
                    end={win.end}
                    dimOpacity={DIM_OPACITY}
                    wordOverlap={WORD_OVERLAP}
                    reducedMotion={instantReveal}
                  />
                </span>
              )
            })}
          </div>

          <div className="process-board">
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
                const win = groupWindows[2 + idx] ?? { start: 0.4, end: 0.92 }
                return (
                  <ProcessStepCard
                    key={step.id}
                    step={step}
                    index={idx}
                    totalWeeks={totalWeeks}
                    trackProgress={activeTrackProgress}
                    segStart={win.start}
                    segEnd={win.end}
                    isMobile={isMobile}
                    instantReveal={instantReveal}
                  />
                )
              })}
            </ol>
          </div>
        </div>
      </div>
    </section>
  )
}

export default function ProcessTimeline(props: ProcessTimelineProps) {
  if (props.steps.length === 0) {
    return null
  }
  return <ProcessTimelineTrack {...props} />
}
