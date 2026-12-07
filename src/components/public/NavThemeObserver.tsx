'use client'

import { useEffect } from 'react'
import {
  resolveActiveNavTheme,
  type NavTheme,
  type ObservedThemeNode,
} from '@/lib/navigation/site-nav'

interface NavThemeObserverProps {
  headerId: string
  defaultTheme?: NavTheme
}

function isNavTheme(value: string | null): value is NavTheme {
  return value === 'light' || value === 'dark'
}

/**
 * Observes top-level `[data-nav-theme]` bands using a single IntersectionObserver sliced
 * at the header's vertical center line and mutates `<header data-theme>` directly in the DOM.
 */
export default function NavThemeObserver({
  headerId,
  defaultTheme = 'dark',
}: NavThemeObserverProps) {
  useEffect(() => {
    const header = document.getElementById(headerId)
    if (!header) return undefined

    let currentTheme: NavTheme = isNavTheme(header.getAttribute('data-theme'))
      ? (header.getAttribute('data-theme') as NavTheme)
      : defaultTheme

    const applyTheme = (next: NavTheme) => {
      if (next === currentTheme) return
      currentTheme = next
      header.setAttribute('data-theme', next)
    }

    const intersectingMap = new Map<Element, boolean>()
    let observer: IntersectionObserver | null = null
    let resizeRaf = 0

    const getThemedNodes = (): HTMLElement[] =>
      Array.from(document.querySelectorAll<HTMLElement>('[data-nav-theme]')).filter((el) => {
        const val = el.getAttribute('data-nav-theme')
        return val === 'light' || val === 'dark'
      })

    const getProbeY = (): number => {
      const rect = header.getBoundingClientRect()
      return rect.height > 0 ? Math.round(rect.top + rect.height / 2) : 48
    }

    const syncFromObserverState = () => {
      const nodes = getThemedNodes()
      const probeY = getProbeY()
      const snapshot: ObservedThemeNode[] = nodes.map((el) => {
        const rect = el.getBoundingClientRect()
        return {
          theme: el.getAttribute('data-nav-theme') as NavTheme,
          intersecting: intersectingMap.get(el) === true,
          top: rect.top,
          bottom: rect.bottom,
        }
      })
      applyTheme(resolveActiveNavTheme(snapshot, probeY, defaultTheme))
    }

    const setupObserver = () => {
      observer?.disconnect()
      intersectingMap.clear()

      const nodes = getThemedNodes()
      if (nodes.length === 0 || typeof IntersectionObserver === 'undefined') {
        applyTheme(defaultTheme)
        return
      }

      const probeY = getProbeY()
      const vh = window.innerHeight || 900
      const bottomMargin = Math.max(0, vh - probeY - 1)

      observer = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            intersectingMap.set(entry.target, entry.isIntersecting)
          }
          const orderedSnapshot: ObservedThemeNode[] = getThemedNodes().map((el) => ({
            theme: el.getAttribute('data-nav-theme') as NavTheme,
            intersecting: intersectingMap.get(el) === true,
            top: intersectingMap.get(el) ? 0 : 1e9,
            bottom: intersectingMap.get(el) ? 1 : -1,
          }))
          // Fast path when at least one section intersects the center probe slice (zero layout reads)
          if (orderedSnapshot.some((item) => item.intersecting)) {
            applyTheme(resolveActiveNavTheme(orderedSnapshot, probeY, defaultTheme))
          } else {
            syncFromObserverState()
          }
        },
        {
          root: null,
          rootMargin: `-${probeY}px 0px -${bottomMargin}px 0px`,
          threshold: 0,
        }
      )

      for (const el of nodes) {
        observer.observe(el)
      }
      syncFromObserverState()
    }

    setupObserver()

    const handleResize = () => {
      window.cancelAnimationFrame(resizeRaf)
      resizeRaf = window.requestAnimationFrame(setupObserver)
    }

    const handleJump = () => {
      window.requestAnimationFrame(syncFromObserverState)
    }

    window.addEventListener('resize', handleResize, { passive: true })
    window.addEventListener('hashchange', handleJump)
    window.addEventListener('popstate', handleJump)

    return () => {
      window.cancelAnimationFrame(resizeRaf)
      window.removeEventListener('resize', handleResize)
      window.removeEventListener('hashchange', handleJump)
      window.removeEventListener('popstate', handleJump)
      observer?.disconnect()
    }
  }, [headerId, defaultTheme])

  return null
}
