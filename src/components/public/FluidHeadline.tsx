'use client'

import dynamic from 'next/dynamic'
import { Fragment, useCallback, useEffect, useRef, useState, type CSSProperties } from 'react'

const LazyFluidCanvasLayer = dynamic(() => import('./FluidCanvasLayer'), {
  ssr: false,
})

export interface FluidHeadlineProps {
  lines: string[]
  className?: string
  style?: CSSProperties
}

export default function FluidHeadline({ lines, className, style }: FluidHeadlineProps) {
  const wrapRef = useRef<HTMLDivElement | null>(null)
  const headingRef = useRef<HTMLHeadingElement | null>(null)
  const [mountWebGL, setMountWebGL] = useState(false)
  const [useCssFallback, setUseCssFallback] = useState(false)

  useEffect(() => {
    if (typeof window === 'undefined') return
    const hoverNone = window.matchMedia('(hover: none)')
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)')
    if (hoverNone.matches || reducedMotion.matches) return

    let active = true
    const rafId = window.requestAnimationFrame(() => {
      if (active) setMountWebGL(true)
    })

    const onMediaChange = () => {
      if (hoverNone.matches || reducedMotion.matches) {
        setMountWebGL(false)
        setUseCssFallback(false)
      } else {
        setMountWebGL(true)
      }
    }

    hoverNone.addEventListener('change', onMediaChange)
    reducedMotion.addEventListener('change', onMediaChange)

    return () => {
      active = false
      window.cancelAnimationFrame(rafId)
      hoverNone.removeEventListener('change', onMediaChange)
      reducedMotion.removeEventListener('change', onMediaChange)
    }
  }, [])

  // Pointer fallback highlight when WebGL / float textures are unavailable
  useEffect(() => {
    if (!useCssFallback) return
    const wrap = wrapRef.current
    const heading = headingRef.current
    if (!wrap || !heading || typeof window === 'undefined') return

    wrap.dataset.fluidFallback = 'true'
    wrap.dataset.fluidState = 'fallback'

    let rafId: number | null = null
    let pendingX = 0
    let pendingY = 0

    const flush = () => {
      rafId = null
      const rect = heading.getBoundingClientRect()
      wrap.style.setProperty('--fx', `${(pendingX - rect.left).toFixed(1)}px`)
      wrap.style.setProperty('--fy', `${(pendingY - rect.top).toFixed(1)}px`)
      wrap.dataset.fluidActive = 'true'
    }

    const onPointerMove = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return
      pendingX = e.clientX
      pendingY = e.clientY
      if (rafId === null) rafId = window.requestAnimationFrame(flush)
    }

    const onPointerLeave = () => {
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId)
        rafId = null
      }
      delete wrap.dataset.fluidActive
    }

    wrap.addEventListener('pointermove', onPointerMove, { passive: true })
    wrap.addEventListener('pointerleave', onPointerLeave)
    wrap.addEventListener('pointercancel', onPointerLeave)

    return () => {
      if (rafId !== null) window.cancelAnimationFrame(rafId)
      wrap.removeEventListener('pointermove', onPointerMove)
      wrap.removeEventListener('pointerleave', onPointerLeave)
      wrap.removeEventListener('pointercancel', onPointerLeave)
      delete wrap.dataset.fluidActive
      delete wrap.dataset.fluidFallback
    }
  }, [useCssFallback])

  const handleWebGLUnavailable = useCallback(() => {
    setUseCssFallback(true)
  }, [])

  const renderLines = () =>
    lines.map((line, idx) => (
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

  const combinedClass = className ? `${className} hero-gradient` : 'hero-gradient'

  return (
    <div ref={wrapRef} className="hero-headline-wrap">
      <h1 ref={headingRef} className={combinedClass} style={style}>
        {renderLines()}
      </h1>

      {mountWebGL && !useCssFallback && (
        <LazyFluidCanvasLayer
          wrapRef={wrapRef}
          headingRef={headingRef}
          layoutKey={lines.join('\n')}
          onWebGLUnavailable={handleWebGLUnavailable}
        />
      )}

      {useCssFallback && (
        <span
          aria-hidden="true"
          className={className ? `${className} hero-fluid-css-fallback` : 'hero-fluid-css-fallback'}
          style={style}
        >
          {renderLines()}
        </span>
      )}
    </div>
  )
}
