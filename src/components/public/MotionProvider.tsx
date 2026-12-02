'use client'

import { useEffect, type ReactNode } from 'react'
import { MotionConfig } from 'framer-motion'
import Lenis from 'lenis'
import 'lenis/dist/lenis.css'

/** Lenis smoothing factor (lower = heavier/silky trail) — tunable */
export const LENIS_LERP = 0.08

export default function MotionProvider({ children }: { children: ReactNode }) {
  useEffect(() => {
    if (typeof window === 'undefined') return undefined

    const mediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)')
    if (mediaQuery.matches) return undefined

    let lenis: Lenis | null = new Lenis({
      lerp: LENIS_LERP,
      smoothWheel: true,
      wheelMultiplier: 0.9,
      touchMultiplier: 1.4,
      syncTouch: false,
      anchors: true,
      autoRaf: false,
      respectReducedMotion: true,
    })

    let rafId = 0
    const onFrame = (time: number) => {
      lenis?.raf(time)
      rafId = window.requestAnimationFrame(onFrame)
    }
    rafId = window.requestAnimationFrame(onFrame)

    const handleMotionChange = (event: MediaQueryListEvent) => {
      if (event.matches && lenis) {
        window.cancelAnimationFrame(rafId)
        lenis.destroy()
        lenis = null
      }
    }
    mediaQuery.addEventListener('change', handleMotionChange)

    return () => {
      mediaQuery.removeEventListener('change', handleMotionChange)
      window.cancelAnimationFrame(rafId)
      lenis?.destroy()
      lenis = null
    }
  }, [])

  return <MotionConfig reducedMotion="user">{children}</MotionConfig>
}
