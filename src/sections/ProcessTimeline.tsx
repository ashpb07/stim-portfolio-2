'use client'

import { memo, useEffect, useId, useMemo, useRef, useState, type CSSProperties } from 'react'
import {
  cubicBezier,
  motion,
  useMotionTemplate,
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
import { buildConnectorPath, type ConnectorSegment } from '@/lib/process/timeline-geometry'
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
const TITLE_DIM_OPACITY = 0.4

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
      label: `Week ${week}`,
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

interface ProcessWeekColumnProps {
  col: ProcessColumnHeader
  index: number
  totalWeeks: number
  trackProgress: MotionValue<number>
  winStart: number
  winEnd: number
  playheadStart: number
  playheadEnd: number
  instantReveal: boolean
}

const ProcessWeekColumn = memo(function ProcessWeekColumn({
  col,
  index,
  totalWeeks,
  trackProgress,
  winStart,
  winEnd,
  playheadStart,
  playheadEnd,
  instantReveal,
}: ProcessWeekColumnProps) {
  const safeHoldBoundary = 1 - HOLD_END
  const playheadSpan = Math.max(0.01, playheadEnd - playheadStart)
  const wStart = playheadStart + (playheadSpan * index) / totalWeeks
  const wMid = playheadStart + (playheadSpan * (index + 0.5)) / totalWeeks
  const wEnd = playheadStart + (playheadSpan * (index + 1)) / totalWeeks
  const isLastCol = index === totalWeeks - 1

  // Build strictly increasing progress stops so every label is guaranteed at opacity 1 by HOLD_END
  const t1 = Math.max(0.001, Math.min(winStart, playheadStart - 0.04))
  const t2 = Math.max(t1 + 0.002, Math.min(winEnd, playheadStart - 0.01))
  const t3 = Math.max(t2 + 0.002, wStart)
  const t4 = Math.max(t3 + 0.002, wMid)
  const t5 = Math.max(t4 + 0.002, Math.min(wEnd, safeHoldBoundary - 0.002))
  const t6 = safeHoldBoundary

  const highlightOpacity = useTransform(
    trackProgress,
    [0, t1, t2, t3, t4, t5, t6, 1],
    [0.42, 0.42, 0.65, 0.65, 1, isLastCol ? 1 : 0.78, 1, 1]
  )

  return (
    <motion.span
      className="process-week-col-label"
      data-week-col={col.week}
      style={{
        opacity: instantReveal ? 1 : highlightOpacity,
      }}
    >
      {col.label}
    </motion.span>
  )
})

interface ProcessConnectorLineProps {
  segment: ConnectorSegment
  trackProgress: MotionValue<number>
  drawStart: number
  drawEnd: number
  instantReveal: boolean
}

const ProcessConnectorLine = memo(function ProcessConnectorLine({
  segment,
  trackProgress,
  drawStart,
  drawEnd,
  instantReveal,
}: ProcessConnectorLineProps) {
  const safeEnd = Math.max(drawStart + 0.01, drawEnd)
  const dashOffset = useTransform(trackProgress, [drawStart, safeEnd], [segment.length, 0], {
    ease: CALM_EASE,
  })
  const lineOpacity = useTransform(
    trackProgress,
    [drawStart, Math.min(safeEnd, drawStart + 0.03)],
    [0, 1],
    { ease: CALM_EASE }
  )
  const endMarkerOpacity = useTransform(
    trackProgress,
    [Math.max(drawStart, safeEnd - 0.04), safeEnd],
    [0, 1],
    { ease: CALM_EASE }
  )

  return (
    <g className="process-connector-group">
      <motion.path
        d={segment.path}
        fill="none"
        className="process-connector-path"
        strokeDasharray={segment.length}
        style={
          instantReveal
            ? { strokeDashoffset: 0, opacity: 1 }
            : { strokeDashoffset: dashOffset, opacity: lineOpacity }
        }
      />
      <motion.circle
        cx={segment.endX}
        cy={segment.endY}
        r={2.5}
        className="process-connector-dot"
        style={instantReveal ? { opacity: 1 } : { opacity: endMarkerOpacity }}
      />
    </g>
  )
})

interface ProcessPlayheadChipLabelProps {
  col: ProcessColumnHeader
  index: number
  totalWeeks: number
  trackProgress: MotionValue<number>
  playheadStart: number
  playheadEnd: number
  instantReveal: boolean
}

const ProcessPlayheadChipLabel = memo(function ProcessPlayheadChipLabel({
  col,
  index,
  totalWeeks,
  trackProgress,
  playheadStart,
  playheadEnd,
  instantReveal,
}: ProcessPlayheadChipLabelProps) {
  const span = Math.max(0.01, playheadEnd - playheadStart)
  const segStart = playheadStart + (span * index) / totalWeeks
  const segEnd = playheadStart + (span * (index + 1)) / totalWeeks
  const isFirst = index === 0
  const isLast = index === totalWeeks - 1

  const opacity = useTransform(trackProgress, (val) => {
    if (instantReveal) return isLast ? 1 : 0
    if (isFirst && val <= segEnd) return 1
    if (isLast && val >= segStart) return 1
    return val >= segStart && val < segEnd ? 1 : 0
  })

  return (
    <motion.span
      className="process-playhead-chip-text"
      style={{
        opacity: instantReveal ? (isLast ? 1 : 0) : opacity,
      }}
    >
      {col.label}
    </motion.span>
  )
})

interface ProcessStepCardProps {
  step: PublicProcessStep & { description?: string | null }
  index: number
  totalWeeks: number
  trackProgress: MotionValue<number>
  segStart: number
  segEnd: number
  isMobile: boolean
  instantReveal: boolean
  cardElRef: (el: HTMLDivElement | null) => void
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
  cardElRef,
}: ProcessStepCardProps) {
  const itemRef = useRef<HTMLLIElement>(null)
  const baseId = useId()
  const titleId = `${baseId}-title`
  const weekId = `${baseId}-week`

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
  const stepNumber = String(index + 1).padStart(2, '0')
  const trimmedDescription = typeof step.description === 'string' ? step.description.trim() : ''

  const startCol = Math.max(1, Math.min(totalWeeks, step.weekStart))
  const endCol = Math.max(startCol + 1, Math.min(totalWeeks + 1, step.weekEnd + 1))

  const segSpan = Math.max(0.001, localEnd - localStart)
  const pillEnd = localStart + segSpan * 0.52
  const weekStartThreshold = localStart + segSpan * 0.16
  const weekEndThreshold = localStart + segSpan * 0.68
  const cardStart = localStart + segSpan * 0.28
  const cardEnd = localEnd

  const iconWindow = Math.max(0.005, Math.min(ICON_POP_WINDOW, (cardEnd - cardStart) * 0.4))
  const tilePopStart = cardStart
  const tilePopEnd = Math.min(cardEnd, cardStart + iconWindow)

  // Card surface & static glow layer smoothly light up from dimmed outline -> full brightness
  const cardSurfaceOpacity = useTransform(activeStepProgress, [cardStart, cardEnd], [0, 1], {
    ease: CALM_EASE,
  })
  const barLitOpacity = useTransform(activeStepProgress, [localStart, cardEnd], [0.52, 1], {
    ease: CALM_EASE,
  })
  const tileOpacity = useTransform(activeStepProgress, [tilePopStart, tilePopEnd], [0, 1], {
    ease: CALM_EASE,
  })
  const tileScale = useTransform(activeStepProgress, [tilePopStart, tilePopEnd], [0.7, 1], {
    ease: CALM_EASE,
  })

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
      aria-labelledby={titleId}
      aria-describedby={weekId}
      style={itemStyle}
    >
      <div className="process-step-meta">
        <span className="process-step-index" aria-hidden="true">
          {stepNumber}
        </span>
        <span className="process-phase-pill">
          <ScrollRevealText
            text={step.phaseLabel}
            progress={activeStepProgress}
            start={localStart}
            end={pillEnd}
            dimOpacity={0.45}
            wordOverlap={WORD_OVERLAP}
            reducedMotion={instantReveal}
          />
        </span>
        <span id={weekId} className="process-week-label">
          <ScrollRevealText
            text={weekLabel}
            progress={activeStepProgress}
            start={weekStartThreshold}
            end={weekEndThreshold}
            dimOpacity={0.48}
            wordOverlap={WORD_OVERLAP}
            reducedMotion={instantReveal}
          />
        </span>
      </div>

      <motion.div
        className="process-card-slot"
        style={instantReveal ? { opacity: 1 } : { opacity: barLitOpacity }}
      >
        <motion.div
          className="process-card-glow"
          aria-hidden="true"
          style={{ opacity: instantReveal ? 1 : cardSurfaceOpacity }}
        />

        <span className="process-top-track" aria-hidden="true" />
        <span className="process-dot process-dot-start" aria-hidden="true" />
        <span className="process-dot process-dot-end" aria-hidden="true" />

        <div ref={cardElRef} className="process-card-fill">
          <motion.div
            className="process-card-surface"
            aria-hidden="true"
            style={{ opacity: instantReveal ? 1 : cardSurfaceOpacity }}
          />

          <motion.span
            className="process-icon-tile"
            aria-hidden="true"
            style={
              instantReveal
                ? { opacity: 1, scale: 1 }
                : {
                    opacity: tileOpacity,
                    scale: tileScale,
                  }
            }
          >
            <ProcessStepIconView icon={step.icon} size={18} />
          </motion.span>

          <div className="process-step-copy">
            <span id={titleId} className="process-step-title">
              <ScrollRevealText
                text={step.title}
                progress={activeStepProgress}
                start={cardStart}
                end={cardEnd}
                dimOpacity={TITLE_DIM_OPACITY}
                wordOverlap={WORD_OVERLAP}
                reducedMotion={instantReveal}
              />
            </span>
            {trimmedDescription ? (
              <span className="process-step-desc">{trimmedDescription}</span>
            ) : null}
          </div>
        </div>
      </motion.div>
    </li>
  )
})

export interface ProcessStepWithOptionalDescription extends PublicProcessStep {
  description?: string | null
}

interface ProcessTimelineProps {
  eyebrow?: string
  title?: string
  subtitle?: string
  steps: ProcessStepWithOptionalDescription[]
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
  const stepsListRef = useRef<HTMLOListElement>(null)
  const cardElsRef = useRef<Array<HTMLDivElement | null>>([])
  const prefersReduced = useReducedMotion()
  const [isMobile, setIsMobile] = useState(false)
  const [connectors, setConnectors] = useState<ConnectorSegment[]>([])
  const [boardSize, setBoardSize] = useState<{ w: number; h: number }>({ w: 0, h: 0 })

  useEffect(() => {
    if (previewMode || typeof window === 'undefined') return undefined
    const mq = window.matchMedia('(max-width: 767px)')
    const sync = () => setIsMobile(mq.matches)
    sync()
    mq.addEventListener('change', sync)
    return () => mq.removeEventListener('change', sync)
  }, [previewMode])

  // Gate will-change cleanly only while #process is near the viewport
  useEffect(() => {
    const el = trackRef.current
    if (!el || typeof IntersectionObserver === 'undefined') return undefined
    const observer = new IntersectionObserver(
      ([entry]) => {
        el.setAttribute('data-near-viewport', entry?.isIntersecting ? 'true' : 'false')
      },
      { rootMargin: '240px 0px' }
    )
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  // Precompute orthogonal connectors on mount/resize/fonts.ready ONLY (never on scroll)
  useEffect(() => {
    if (isMobile) {
      return undefined
    }

    const measureConnectors = () => {
      const listEl = stepsListRef.current
      if (!listEl) return
      const listRect = listEl.getBoundingClientRect()
      if (listRect.width <= 0 || listRect.height <= 0) return

      const boxes = steps.map((_, idx) => {
        const el = cardElsRef.current[idx]
        if (!el) return null
        const r = el.getBoundingClientRect()
        return {
          left: r.left - listRect.left,
          top: r.top - listRect.top,
          right: r.right - listRect.left,
          bottom: r.bottom - listRect.top,
          width: r.width,
          height: r.height,
        }
      })

      const next: ConnectorSegment[] = []
      for (let i = 0; i < boxes.length - 1; i++) {
        const from = boxes[i]
        const to = boxes[i + 1]
        if (!from || !to) continue
        const geom = buildConnectorPath(from, to, listRect.width)
        next.push({ id: `${steps[i]!.id}->${steps[i + 1]!.id}`, ...geom })
      }
      setBoardSize({ w: Math.round(listRect.width), h: Math.round(listRect.height) })
      setConnectors(next)
    }

    measureConnectors()
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(measureConnectors) : null
    if (stepsListRef.current) ro?.observe(stepsListRef.current)
    let cancelled = false
    if (typeof document !== 'undefined' && document.fonts?.ready) {
      void document.fonts.ready.then(() => {
        if (!cancelled) measureConnectors()
      })
    }

    return () => {
      cancelled = true
      ro?.disconnect()
    }
  }, [steps, isMobile])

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

  const stepFirstWindow = groupWindows[2] ?? { start: 0.24, end: 0.48 }
  const stepLastWindow = groupWindows[groupWindows.length - 1] ?? {
    start: 0.65,
    end: 1 - HOLD_END,
  }
  const playheadStart = stepFirstWindow.start
  const playheadEnd = Math.max(playheadStart + 0.05, stepLastWindow.end)

  const playheadXPercent = useTransform(
    activeTrackProgress,
    [playheadStart, playheadEnd],
    [0, 100],
    { ease: CALM_EASE }
  )
  const playheadTransform = useMotionTemplate`translate3d(${playheadXPercent}%, 0, 0)`
  const chipAnchorPercent = useTransform(playheadXPercent, [0, 14, 86, 100], [0, -50, -50, -100])
  const chipTransform = useMotionTemplate`translate3d(${chipAnchorPercent}%, 0, 0)`
  const playheadOpacity = useTransform(
    activeTrackProgress,
    [Math.max(0, playheadStart - 0.04), playheadStart + 0.02],
    [0.35, 1],
    { ease: CALM_EASE }
  )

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
      data-near-viewport="false"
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
                <ProcessWeekColumn
                  key={col.week}
                  col={col}
                  index={idx}
                  totalWeeks={totalWeeks}
                  trackProgress={activeTrackProgress}
                  winStart={win.start}
                  winEnd={win.end}
                  playheadStart={playheadStart}
                  playheadEnd={playheadEnd}
                  instantReveal={instantReveal}
                />
              )
            })}
          </div>

          <div className="process-board">
            <div
              className="process-grid-lines"
              aria-hidden="true"
              style={{ '--process-cols': totalWeeks } as CSSProperties}
            >
              {columns.map((col, idx) => (
                <div
                  key={col.week}
                  className={
                    idx % 2 === 1
                      ? 'process-grid-col-line process-grid-col-line--alt'
                      : 'process-grid-col-line'
                  }
                />
              ))}
            </div>

            {!isMobile && (
              <div className="process-playhead-track" aria-hidden="true">
                <motion.div
                  className="process-playhead-mover"
                  data-testid="process-playhead"
                  style={
                    instantReveal
                      ? { transform: 'translate3d(100%, 0, 0)', opacity: 1 }
                      : { transform: playheadTransform, opacity: playheadOpacity }
                  }
                >
                  <motion.span
                    className="process-playhead-chip"
                    style={{
                      transform: instantReveal ? 'translate3d(-100%, 0, 0)' : chipTransform,
                    }}
                  >
                    {columns.map((col, idx) => (
                      <ProcessPlayheadChipLabel
                        key={col.week}
                        col={col}
                        index={idx}
                        totalWeeks={totalWeeks}
                        trackProgress={activeTrackProgress}
                        playheadStart={playheadStart}
                        playheadEnd={playheadEnd}
                        instantReveal={instantReveal}
                      />
                    ))}
                  </motion.span>
                  <span className="process-playhead-line" />
                </motion.div>
              </div>
            )}

            <div className="process-steps-stage">
              {!isMobile && boardSize.w > 0 && boardSize.h > 0 && connectors.length > 0 && (
                <svg
                  className="process-connectors"
                  aria-hidden="true"
                  viewBox={`0 0 ${boardSize.w} ${boardSize.h}`}
                  width={boardSize.w}
                  height={boardSize.h}
                >
                  {connectors.map((segment, idx) => {
                    const nextWin = groupWindows[2 + idx + 1] ?? stepLastWindow
                    return (
                      <ProcessConnectorLine
                        key={segment.id}
                        segment={segment}
                        trackProgress={activeTrackProgress}
                        drawStart={nextWin.start}
                        drawEnd={nextWin.start + (nextWin.end - nextWin.start) * 0.6}
                        instantReveal={instantReveal}
                      />
                    )
                  })}
                </svg>
              )}

              <ol
                ref={stepsListRef}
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
                      cardElRef={(el) => {
                        cardElsRef.current[idx] = el
                      }}
                    />
                  )
                })}
              </ol>
            </div>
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
