'use client'

import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
  type RefObject,
} from 'react'
import Link from 'next/link'
import { useMotionValue, useMotionValueEvent, useSpring, type MotionValue } from 'framer-motion'
import {
  CLOSING_CURSOR_SPRING,
  CLOSING_GHOST_FILL_COLOR,
  CLOSING_GHOST_STROKE_COLOR,
  CLOSING_LINES,
  evaluateClosingLineMotion,
  evaluateClosingLinksMotion,
} from '@/lib/projects/closing-motion'

export interface ClosingLineOffset {
  left: number
  top: number
}

export interface ClosingGeometryMetrics {
  closingAbsLeft: number
  closingAbsTop: number
  viewportWidth: number
  viewportHeight: number
  isMobile: boolean
  lineOffsets: ClosingLineOffset[]
}

interface ProjectsClosingBlockProps {
  closingRef: RefObject<HTMLDivElement | null>
  smoothProgress: MotionValue<number>
  prefersReduced: boolean
  closingMetricsRef: RefObject<ClosingGeometryMetrics>
  lineStageRefs: RefObject<Array<HTMLDivElement | null>>
}

export default function ProjectsClosingBlock({
  closingRef,
  smoothProgress,
  prefersReduced,
  closingMetricsRef,
  lineStageRefs,
}: ProjectsClosingBlockProps) {
  const rawUid = useId()
  const uid = rawUid.replace(/[^a-zA-Z0-9_-]/g, '')
  const [supportsCursorLight, setSupportsCursorLight] = useState(false)

  const lineMotionRefs = useRef<Array<HTMLDivElement | null>>([null, null, null])
  const sweepRefs = useRef<Array<HTMLDivElement | null>>([null, null, null])
  const cursorGlowRefs = useRef<Array<HTMLDivElement | null>>([null, null, null])
  const linksRef = useRef<HTMLDivElement | null>(null)
  const lastLineStatesRef = useRef<Array<ReturnType<typeof evaluateClosingLineMotion> | null>>([
    null,
    null,
    null,
  ])
  const lastLineOpacitiesRef = useRef<Array<string>>(['', '', ''])
  const lastLinksOpacityRef = useRef<string>('')
  const cursorActiveRef = useRef(false)

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return undefined
    const mql = window.matchMedia('(hover: hover) and (pointer: fine)')
    const sync = () => setSupportsCursorLight(mql.matches && !prefersReduced)
    sync()
    mql.addEventListener('change', sync)
    return () => mql.removeEventListener('change', sync)
  }, [prefersReduced])

  const cursorRawX = useMotionValue(0)
  const cursorRawY = useMotionValue(0)
  const cursorSmoothX = useSpring(cursorRawX, CLOSING_CURSOR_SPRING)
  const cursorSmoothY = useSpring(cursorRawY, CLOSING_CURSOR_SPRING)
  const cursorTargetOpacity = useMotionValue(0)
  const cursorOpacity = useSpring(cursorTargetOpacity, {
    stiffness: 220,
    damping: 30,
    mass: 0.4,
  })

  const syncCursorGlow = useCallback(() => {
    if (prefersReduced || !supportsCursorLight) return
    const op = cursorOpacity.get()
    const opStr = op <= 0.002 ? '0' : op >= 0.998 ? '1' : op.toFixed(3)
    const cx = cursorSmoothX.get()
    const cy = cursorSmoothY.get()
    const m = closingMetricsRef.current

    if (op <= 0.002) {
      cursorActiveRef.current = false
    }

    for (let i = 0; i < CLOSING_LINES.length; i++) {
      const glowEl = cursorGlowRefs.current[i]
      if (!glowEl) continue
      glowEl.style.opacity = opStr
      if (op > 0.002) {
        const lineState = lastLineStatesRef.current[i]
        const offset = m.lineOffsets[i]
        const lx = cx - ((offset?.left ?? 0) + (lineState?.xPx ?? 0))
        const ly = cy - ((offset?.top ?? 0) + (lineState?.yPx ?? 0))
        glowEl.style.transform = `translate3d(${lx.toFixed(1)}px, ${ly.toFixed(1)}px, 0)`
      }
    }
  }, [
    prefersReduced,
    supportsCursorLight,
    cursorOpacity,
    cursorSmoothX,
    cursorSmoothY,
    closingMetricsRef,
  ])

  const syncScrollDrivenStyles = useCallback(
    (progress: number) => {
      if (prefersReduced) return
      const m = closingMetricsRef.current

      for (let i = 0; i < CLOSING_LINES.length; i++) {
        const state = evaluateClosingLineMotion(
          i,
          progress,
          m.viewportWidth,
          m.viewportHeight,
          m.isMobile
        )
        lastLineStatesRef.current[i] = state

        const motionEl = lineMotionRefs.current[i]
        if (motionEl) {
          motionEl.style.transform = `translate3d(${state.xPx.toFixed(2)}px, ${state.yPx.toFixed(2)}px, 0) skewX(${state.skewDeg.toFixed(2)}deg) scale(${state.scale.toFixed(4)})`
          const nextOp = state.opacity >= 0.999 ? '1' : state.opacity.toFixed(3)
          if (lastLineOpacitiesRef.current[i] !== nextOp) {
            lastLineOpacitiesRef.current[i] = nextOp
            motionEl.style.opacity = nextOp
          }
        }

        const sweepEl = sweepRefs.current[i]
        if (sweepEl) {
          sweepEl.style.transform = `translate3d(${state.sweepTranslatePct.toFixed(2)}%, 0px, 0)`
        }
      }

      const linksEl = linksRef.current
      if (linksEl) {
        const linksState = evaluateClosingLinksMotion(progress)
        linksEl.style.transform = `translate3d(0px, ${linksState.yPx.toFixed(2)}px, 0)`
        const nextLinksOp = linksState.opacity >= 0.999 ? '1' : linksState.opacity.toFixed(3)
        if (lastLinksOpacityRef.current !== nextLinksOp) {
          lastLinksOpacityRef.current = nextLinksOp
          linksEl.style.opacity = nextLinksOp
        }
      }

      if (cursorActiveRef.current) {
        syncCursorGlow()
      }
    },
    [prefersReduced, closingMetricsRef, syncCursorGlow]
  )

  useEffect(() => {
    syncScrollDrivenStyles(smoothProgress.get())
  }, [prefersReduced, smoothProgress, syncScrollDrivenStyles])

  useMotionValueEvent(smoothProgress, 'change', syncScrollDrivenStyles)
  useMotionValueEvent(cursorSmoothX, 'change', syncCursorGlow)
  useMotionValueEvent(cursorSmoothY, 'change', syncCursorGlow)
  useMotionValueEvent(cursorOpacity, 'change', syncCursorGlow)

  const handlePointerMove = useCallback(
    (event: ReactPointerEvent<HTMLDivElement>) => {
      if (!supportsCursorLight || prefersReduced) return
      const m = closingMetricsRef.current
      const viewportLeft = m.closingAbsLeft - window.scrollX
      const viewportTop = m.closingAbsTop - window.scrollY
      cursorActiveRef.current = true
      cursorRawX.set(event.clientX - viewportLeft)
      cursorRawY.set(event.clientY - viewportTop)
      if (cursorTargetOpacity.get() < 1) {
        cursorTargetOpacity.set(1)
      }
    },
    [
      supportsCursorLight,
      prefersReduced,
      closingMetricsRef,
      cursorRawX,
      cursorRawY,
      cursorTargetOpacity,
    ]
  )

  const handlePointerEnter = useCallback(
    (event: ReactPointerEvent<HTMLDivElement>) => {
      if (!supportsCursorLight || prefersReduced) return
      const m = closingMetricsRef.current
      const viewportLeft = m.closingAbsLeft - window.scrollX
      const viewportTop = m.closingAbsTop - window.scrollY
      cursorActiveRef.current = true
      cursorRawX.jump(event.clientX - viewportLeft)
      cursorRawY.jump(event.clientY - viewportTop)
      cursorTargetOpacity.set(1)
    },
    [
      supportsCursorLight,
      prefersReduced,
      closingMetricsRef,
      cursorRawX,
      cursorRawY,
      cursorTargetOpacity,
    ]
  )

  const handlePointerLeave = useCallback(() => {
    cursorTargetOpacity.set(0)
  }, [cursorTargetOpacity])

  const setLineStageRef = useCallback(
    (idx: number) => (el: HTMLDivElement | null) => {
      lineStageRefs.current[idx] = el
    },
    [lineStageRefs]
  )

  return (
    <div
      ref={closingRef}
      className="projects-closing-block"
      data-closing-active="false"
      data-closing-reduced={prefersReduced ? 'true' : 'false'}
      onPointerMove={handlePointerMove}
      onPointerEnter={handlePointerEnter}
      onPointerLeave={handlePointerLeave}
      style={
        {
          '--projects-closing-ghost-color': CLOSING_GHOST_FILL_COLOR,
        } as CSSProperties
      }
    >
      {/* Hidden SVG definitions defining each text shape once for base & mask */}
      <svg className="projects-closing-defs-svg" width="0" height="0" aria-hidden="true">
        <defs>
          {CLOSING_LINES.map((line, idx) => {
            const textId = `projects-closing-text-${uid}-${idx}`
            const maskId = `projects-closing-mask-${uid}-${idx}`
            return (
              <g key={line.text}>
                <text
                  id={textId}
                  x="500"
                  y="142"
                  textAnchor="middle"
                  fontFamily="var(--font-kanit), 'Kanit', sans-serif"
                  fontWeight="900"
                  fontSize="162"
                  letterSpacing="-5"
                  textRendering="geometricPrecision"
                >
                  {line.text}
                </text>
                <mask
                  id={maskId}
                  maskUnits="objectBoundingBox"
                  maskContentUnits="objectBoundingBox"
                >
                  <rect width="1" height="1" fill="black" />
                  <g transform="scale(0.001, 0.00555556)">
                    <use href={`#${textId}`} fill="white" />
                  </g>
                </mask>
              </g>
            )
          })}
        </defs>
      </svg>

      <div className="projects-closing-ghost" aria-hidden="true">
        {CLOSING_LINES.map((line, idx) => {
          const textId = `projects-closing-text-${uid}-${idx}`
          const maskId = `projects-closing-mask-${uid}-${idx}`
          return (
            <div
              key={line.text}
              ref={(el) => {
                lineMotionRefs.current[idx] = el
              }}
              className="projects-closing-line-motion"
              data-closing-line={idx}
            >
              <div ref={setLineStageRef(idx)} className="projects-closing-line-stage">
                {/* Base outline + subtle dim ghost shape */}
                <svg
                  className="projects-closing-line-base"
                  viewBox="0 0 1000 180"
                  preserveAspectRatio="xMidYMid meet"
                  focusable="false"
                >
                  <use
                    href={`#${textId}`}
                    fill={CLOSING_GHOST_FILL_COLOR}
                    stroke={CLOSING_GHOST_STROKE_COLOR}
                    strokeWidth="2.2"
                    paintOrder="stroke fill"
                  />
                </svg>

                {/* Compositor-friendly HTML mask container translating gradient layers via transform only */}
                <div
                  className="projects-closing-line-lit-mask"
                  style={{
                    WebkitMaskImage: `url(#${maskId})`,
                    maskImage: `url(#${maskId})`,
                    WebkitMaskRepeat: 'no-repeat',
                    maskRepeat: 'no-repeat',
                    WebkitMaskSize: '100% 100%',
                    maskSize: '100% 100%',
                  }}
                >
                  {prefersReduced ? (
                    <div className="projects-closing-lit-static" />
                  ) : (
                    <>
                      <div
                        ref={(el) => {
                          sweepRefs.current[idx] = el
                        }}
                        className="projects-closing-sweep-layer"
                      />
                      {supportsCursorLight && (
                        <div
                          ref={(el) => {
                            cursorGlowRefs.current[idx] = el
                          }}
                          className="projects-closing-cursor-glow"
                          style={{ opacity: 0 }}
                        />
                      )}
                      <div
                        className="projects-closing-shimmer"
                        style={
                          {
                            '--shimmer-delay': `${idx * 0.45}s`,
                          } as CSSProperties
                        }
                      />
                    </>
                  )}
                </div>
              </div>
            </div>
          )
        })}
      </div>

      <div ref={linksRef} className="projects-closing-links">
        <Link href="/projects" className="projects-closing-link">
          <span className="projects-closing-link-label">All Case Studies</span>
          <span className="projects-closing-link-arrow" aria-hidden="true">
            →
          </span>
        </Link>
        <a href="#contact" className="projects-closing-link">
          <span className="projects-closing-link-label">Start a Project</span>
          <span className="projects-closing-link-arrow" aria-hidden="true">
            →
          </span>
        </a>
      </div>
    </div>
  )
}
