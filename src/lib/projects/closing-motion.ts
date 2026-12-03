import { clamp01 } from '@/lib/projects/gallery-motion'

/** Spring smoothing for closing block scroll-driven layers (critically damped) */
export const CLOSING_SPRING = {
  stiffness: 105,
  damping: 30,
  mass: 0.8,
  restDelta: 0.0005,
} as const

/** Spring smoothing for desktop cursor light tracking */
export const CLOSING_CURSOR_SPRING = {
  stiffness: 180,
  damping: 26,
  mass: 0.5,
  restDelta: 0.001,
} as const

/** Opposing horizontal line travel amplitude (vw) on desktop and <768px mobile */
export const CLOSING_LINE_X_DESKTOP_VW = 14
export const CLOSING_LINE_X_MOBILE_VW = 6

/** Skew & scale range eased across scroll progress (0 -> 1) */
export const CLOSING_SKEW_START_DEG = -6
export const CLOSING_SKEW_END_DEG = 0
export const CLOSING_SCALE_START = 0.92
export const CLOSING_SCALE_END = 1.04

/** Dim ghost fill + thin outline tokens matching the site palette */
export const CLOSING_GHOST_FILL_COLOR = 'rgba(255, 255, 255, 0.10)'
export const CLOSING_GHOST_STROKE_COLOR = 'rgba(255, 255, 255, 0.22)'

/** Per-line vertical parallax ranges (vh) and staggered scroll sweep windows */
export interface ClosingLineConfig {
  text: string
  direction: 1 | -1
  yStartVh: number
  yEndVh: number
  entranceStart: number
  entranceEnd: number
  sweepStart: number
  sweepEnd: number
}

export const CLOSING_LINES: readonly ClosingLineConfig[] = [
  {
    text: 'OUR',
    direction: 1,
    yStartVh: 16,
    yEndVh: -12,
    entranceStart: 0.0,
    entranceEnd: 0.22,
    sweepStart: 0.1,
    sweepEnd: 0.54,
  },
  {
    text: 'WORK',
    direction: -1,
    yStartVh: 13,
    yEndVh: -9,
    entranceStart: 0.05,
    entranceEnd: 0.27,
    sweepStart: 0.18,
    sweepEnd: 0.64,
  },
  {
    text: 'PROJECTS',
    direction: 1,
    yStartVh: 10,
    yEndVh: -6,
    entranceStart: 0.1,
    entranceEnd: 0.32,
    sweepStart: 0.26,
    sweepEnd: 0.74,
  },
] as const

/** Sweep gradient layer translation percentages (element width = 260% of line box) */
export const CLOSING_SWEEP_START_PCT = -65
export const CLOSING_SWEEP_END_PCT = 0

export function easeOutCubic(value: number): number {
  const t = clamp01(value)
  return 1 - (1 - t) ** 3
}

export function easeInOutCubic(value: number): number {
  const t = clamp01(value)
  return t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2
}

export interface ClosingLineMotionState {
  xPx: number
  yPx: number
  skewDeg: number
  scale: number
  opacity: number
  sweepTranslatePct: number
}

export function evaluateClosingLineMotion(
  lineIndex: number,
  progress: number,
  viewportWidth: number,
  viewportHeight: number,
  isMobile: boolean
): ClosingLineMotionState {
  const config = CLOSING_LINES[Math.max(0, Math.min(CLOSING_LINES.length - 1, lineIndex))]!
  const p = clamp01(progress)
  const vw = Math.max(320, Number.isFinite(viewportWidth) ? viewportWidth : 1440)
  const vh = Math.max(320, Number.isFinite(viewportHeight) ? viewportHeight : 900)

  const amplitudeVw = isMobile ? CLOSING_LINE_X_MOBILE_VW : CLOSING_LINE_X_DESKTOP_VW
  const amplitudePx = (amplitudeVw / 100) * vw
  // Crosses exact centered x = 0 at p = 0.5 and continues past it
  const xPx = config.direction * amplitudePx * (1 - 2 * p)

  const yStartPx = (config.yStartVh / 100) * vh
  const yEndPx = (config.yEndVh / 100) * vh
  const yPx = yStartPx + (yEndPx - yStartPx) * p

  const easedShape = easeInOutCubic(p)
  const skewDeg =
    CLOSING_SKEW_START_DEG + (CLOSING_SKEW_END_DEG - CLOSING_SKEW_START_DEG) * easedShape
  const scale = CLOSING_SCALE_START + (CLOSING_SCALE_END - CLOSING_SCALE_START) * easedShape

  const entranceSpan = Math.max(0.01, config.entranceEnd - config.entranceStart)
  const opacity = easeOutCubic((p - config.entranceStart) / entranceSpan)

  const sweepSpan = Math.max(0.01, config.sweepEnd - config.sweepStart)
  const sweepT = easeInOutCubic((p - config.sweepStart) / sweepSpan)
  const sweepTranslatePct =
    CLOSING_SWEEP_START_PCT + (CLOSING_SWEEP_END_PCT - CLOSING_SWEEP_START_PCT) * sweepT

  return {
    xPx: Object.is(xPx, -0) ? 0 : xPx,
    yPx: Object.is(yPx, -0) ? 0 : yPx,
    skewDeg: Object.is(skewDeg, -0) ? 0 : skewDeg,
    scale,
    opacity,
    sweepTranslatePct: Object.is(sweepTranslatePct, -0) ? 0 : sweepTranslatePct,
  }
}

export interface ClosingLinksMotionState {
  yPx: number
  opacity: number
}

export function evaluateClosingLinksMotion(progress: number): ClosingLinksMotionState {
  const p = clamp01(progress)
  const t = easeOutCubic((p - 0.14) / 0.28)
  const yPx = 24 * (1 - t)
  return {
    yPx: Object.is(yPx, -0) ? 0 : yPx,
    opacity: t,
  }
}
