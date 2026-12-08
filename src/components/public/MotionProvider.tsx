'use client'

import { createContext, useCallback, useContext, useEffect, useRef, type ReactNode } from 'react'
import { usePathname } from 'next/navigation'
import { MotionConfig } from 'framer-motion'
import Lenis from 'lenis'
import 'lenis/dist/lenis.css'

/** Lenis smoothing factor (lower = heavier/silky trail) — tunable */
export const LENIS_LERP = 0.08

interface LenisControlContextValue {
  stopScroll: () => void
  startScroll: () => void
  scrollTo: (target: string | number | HTMLElement, options?: { immediate?: boolean }) => void
}

const NOOP_CONTROL: LenisControlContextValue = {
  stopScroll: () => {},
  startScroll: () => {},
  scrollTo: (target) => {
    if (typeof window === 'undefined' || typeof target !== 'string') return
    if (target.startsWith('#')) {
      const el = document.getElementById(target.slice(1))
      el?.scrollIntoView({ behavior: 'auto' })
    }
  },
}

const LenisControlContext = createContext<LenisControlContextValue>(NOOP_CONTROL)

export function useLenisControl(): LenisControlContextValue {
  return useContext(LenisControlContext)
}

export default function MotionProvider({ children }: { children: ReactNode }) {
  const pathname = usePathname()
  const isAdminRoute = pathname?.startsWith('/admin') ?? false
  const lenisRef = useRef<Lenis | null>(null)

  useEffect(() => {
    if (typeof window === 'undefined' || isAdminRoute) return undefined

    const reduceQuery = window.matchMedia('(prefers-reduced-motion: reduce)')
    const coarsePointerQuery = window.matchMedia('(hover: none) and (pointer: coarse)')
    // Keep pure native scrolling for reduced-motion or primary touch devices
    if (reduceQuery.matches || coarsePointerQuery.matches) return undefined

    const lenis = new Lenis({
      lerp: LENIS_LERP,
      smoothWheel: true,
      wheelMultiplier: 0.9,
      touchMultiplier: 1.4,
      syncTouch: false,
      anchors: true,
      autoRaf: false,
      respectReducedMotion: true,
    })
    lenisRef.current = lenis

    let rafId = 0
    const onFrame = (time: number) => {
      lenisRef.current?.raf(time)
      rafId = window.requestAnimationFrame(onFrame)
    }
    rafId = window.requestAnimationFrame(onFrame)

    const destroyLenis = () => {
      window.cancelAnimationFrame(rafId)
      lenisRef.current?.destroy()
      lenisRef.current = null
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

  const stopScroll = useCallback(() => {
    lenisRef.current?.stop()
  }, [])

  const startScroll = useCallback(() => {
    lenisRef.current?.start()
  }, [])

  const scrollTo = useCallback(
    (target: string | number | HTMLElement, options?: { immediate?: boolean }) => {
      const lenis = lenisRef.current
      if (lenis) {
        lenis.start()
        lenis.scrollTo(target, { immediate: Boolean(options?.immediate) })
        return
      }
      if (typeof window === 'undefined') return
      if (typeof target === 'string' && target.startsWith('#')) {
        const el = document.getElementById(target.slice(1))
        if (el) {
          el.scrollIntoView({ behavior: options?.immediate ? 'auto' : 'smooth' })
        }
      }
    },
    []
  )

  return (
    <LenisControlContext.Provider value={{ stopScroll, startScroll, scrollTo }}>
      <MotionConfig reducedMotion="user">{children}</MotionConfig>
    </LenisControlContext.Provider>
  )
}
