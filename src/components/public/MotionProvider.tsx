'use client'

import { useEffect, type ReactNode } from 'react'
import { usePathname } from 'next/navigation'
import { MotionConfig } from 'framer-motion'
import Lenis from 'lenis'
import 'lenis/dist/lenis.css'

/** Lenis smoothing factor (lower = heavier/silky trail) — tunable */
export const LENIS_LERP = 0.08

export default function MotionProvider({ children }: { children: ReactNode }) {
  const pathname = usePathname()
  const isAdminRoute = pathname?.startsWith('/admin') ?? false

  useEffect(() => {
    if (typeof window === 'undefined' || isAdminRoute) return undefined

    const reduceQuery = window.matchMedia('(prefers-reduced-motion: reduce)')
    const coarsePointerQuery = window.matchMedia('(hover: none) and (pointer: coarse)')
    // Keep pure native scrolling for reduced-motion or primary touch devices
    if (reduceQuery.matches || coarsePointerQuery.matches) return undefined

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

    const destroyLenis = () => {
      window.cancelAnimationFrame(rafId)
      lenis?.destroy()
      lenis = null
    }

    const handleMotionChange = (event: MediaQueryListEvent) => {
      if (event.matches) destroyLenis()
    }
    reduceQuery.addEventListener('change', handleMotionChange)

    return () => {
      reduceQuery.removeEventListener('change', handleMotionChange)
      destroyLenis()
    }
  }, [isAdminRoute])

  return <MotionConfig reducedMotion="user">{children}</MotionConfig>
}
