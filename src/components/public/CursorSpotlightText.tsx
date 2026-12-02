'use client'

import { Fragment, useCallback, useEffect, useRef, type CSSProperties, type RefObject } from 'react'

type SpotlightElementTag = 'h1' | 'h2' | 'h3' | 'p' | 'span' | 'div'

export interface CursorSpotlightTextProps {
  lines: string[]
  as?: SpotlightElementTag
  className?: string
  style?: CSSProperties
  'data-testid'?: string
}

/**
 * Tracks pointer movement inside `ref` via requestAnimationFrame and updates
 * `--mx` / `--my` CSS custom properties without React re-renders.
 * Disabled automatically for touch-only (`hover: none`) and `prefers-reduced-motion`.
 */
export function useCursorSpotlight<T extends HTMLElement>(ref: RefObject<T | null>): void {
  useEffect(() => {
    const el = ref.current
    if (!el || typeof window === 'undefined') return

    const hoverNoneQuery = window.matchMedia('(hover: none)')
    const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)')

    let rafId: number | null = null
    let pendingX = 0
    let pendingY = 0
    let listenersAttached = false

    const cancelFrame = () => {
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId)
        rafId = null
      }
    }

    const resetSpotlight = () => {
      cancelFrame()
      delete el.dataset.spotlightActive
    }

    const flushPosition = () => {
      rafId = null
      const rect = el.getBoundingClientRect()
      const x = pendingX - rect.left
      const y = pendingY - rect.top
      el.style.setProperty('--mx', `${x.toFixed(1)}px`)
      el.style.setProperty('--my', `${y.toFixed(1)}px`)
      el.dataset.spotlightActive = 'true'
    }

    const handlePointerMove = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return
      pendingX = e.clientX
      pendingY = e.clientY
      if (rafId === null) {
        rafId = window.requestAnimationFrame(flushPosition)
      }
    }

    const handlePointerLeave = () => {
      resetSpotlight()
    }

    const attach = () => {
      if (listenersAttached) return
      el.addEventListener('pointermove', handlePointerMove, { passive: true })
      el.addEventListener('pointerleave', handlePointerLeave)
      el.addEventListener('pointercancel', handlePointerLeave)
      listenersAttached = true
    }

    const detach = () => {
      if (!listenersAttached) return
      el.removeEventListener('pointermove', handlePointerMove)
      el.removeEventListener('pointerleave', handlePointerLeave)
      el.removeEventListener('pointercancel', handlePointerLeave)
      listenersAttached = false
      resetSpotlight()
    }

    const syncEnvironment = () => {
      if (hoverNoneQuery.matches || reducedMotionQuery.matches) {
        detach()
      } else {
        attach()
      }
    }

    syncEnvironment()
    hoverNoneQuery.addEventListener('change', syncEnvironment)
    reducedMotionQuery.addEventListener('change', syncEnvironment)

    return () => {
      hoverNoneQuery.removeEventListener('change', syncEnvironment)
      reducedMotionQuery.removeEventListener('change', syncEnvironment)
      detach()
    }
  }, [ref])
}

function renderLines(lines: string[]) {
  return lines.map((line, idx) => (
    <Fragment key={idx}>
      {idx > 0 && (
        <>
          {' '}
          <br />
        </>
      )}
      {line}
    </Fragment>
  ))
}

/**
 * Renders gradient headline text with a cursor-following radial color-reveal overlay
 * clipped strictly to the letter glyphs.
 */
export default function CursorSpotlightText({
  lines,
  as = 'span',
  className,
  style,
  'data-testid': testId,
}: CursorSpotlightTextProps) {
  const ref = useRef<HTMLElement | null>(null)
  useCursorSpotlight(ref)

  const setRef = useCallback((node: HTMLElement | null) => {
    ref.current = node
  }, [])

  const Tag = as
  const combinedClassName = className ? `hero-spotlight-root ${className}` : 'hero-spotlight-root'

  return (
    <Tag ref={setRef} className={combinedClassName} style={style} data-testid={testId}>
      <span className="hero-gradient" style={{ display: 'block' }}>
        {renderLines(lines)}
      </span>
      <span aria-hidden="true" className="hero-spotlight-overlay">
        {renderLines(lines)}
      </span>
    </Tag>
  )
}
