'use client'

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from 'react'
import { useReducedMotion } from 'framer-motion'
import ScrambleText, { type ScrambleTextHandle } from '@/components/public/ScrambleText'
import type { PublicHeroStat } from '@/lib/services/public-content'

const LABEL_DELAY_MS = 120
const TOUCH_STAGGER_MS = 150
const TOUCH_INTERSECTION_THRESHOLD = 0.6

interface HeroStatsProps {
  stats: PublicHeroStat[]
}

interface HeroStatItemProps {
  stat: PublicHeroStat
  prefersReduced: boolean
  registerObserverTarget: (
    index: number,
    el: HTMLDivElement | null,
    trigger: (delayMs: number) => void
  ) => void
  index: number
}

function HeroStatItem({ stat, prefersReduced, registerObserverTarget, index }: HeroStatItemProps) {
  const itemRef = useRef<HTMLDivElement | null>(null)
  const valueRef = useRef<ScrambleTextHandle | null>(null)
  const labelRef = useRef<ScrambleTextHandle | null>(null)
  const activePartsRef = useRef(0)
  const [hovered, setHovered] = useState(false)

  useEffect(() => {
    activePartsRef.current = 0
  }, [stat.value, stat.label])

  const handlePartComplete = useCallback(() => {
    activePartsRef.current = Math.max(0, activePartsRef.current - 1)
  }, [])

  const startScramble = useCallback(
    (staggerMs = 0) => {
      if (prefersReduced || activePartsRef.current > 0) {
        return
      }
      let started = 0
      const didStartValue = valueRef.current?.play(staggerMs) ?? false
      if (didStartValue) {
        started += 1
      }
      const labelDelayMs = didStartValue ? staggerMs + LABEL_DELAY_MS : staggerMs
      const didStartLabel = labelRef.current?.play(labelDelayMs) ?? false
      if (didStartLabel) {
        started += 1
      }
      activePartsRef.current = started
    },
    [prefersReduced]
  )

  useEffect(() => {
    const el = itemRef.current
    registerObserverTarget(index, el, startScramble)
    return () => {
      registerObserverTarget(index, null, startScramble)
    }
  }, [index, registerObserverTarget, startScramble])

  const handlePointerEnter = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== 'mouse' && e.pointerType !== 'pen') {
      return
    }
    if (prefersReduced) {
      return
    }
    if (
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      !window.matchMedia('(hover: hover) and (pointer: fine)').matches
    ) {
      return
    }
    setHovered(true)
    startScramble(0)
  }

  const handlePointerLeave = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== 'mouse' && e.pointerType !== 'pen') {
      return
    }
    setHovered(false)
  }

  return (
    <div
      ref={itemRef}
      className="hero-stat-item"
      data-hero-stat-id={stat.id}
      data-hovered={hovered && !prefersReduced ? 'true' : 'false'}
      onPointerEnter={handlePointerEnter}
      onPointerLeave={handlePointerLeave}
    >
      <div
        className="display hero-stat-value"
        style={{
          fontSize: 'clamp(2rem,4vw,3rem)',
          color: 'rgba(255,255,255,0.9)',
          lineHeight: 1,
        }}
      >
        <ScrambleText
          ref={valueRef}
          text={stat.value}
          reducedMotion={prefersReduced}
          onComplete={handlePartComplete}
        />
      </div>
      <div className="hero-stat-label">
        <ScrambleText
          ref={labelRef}
          text={stat.label}
          reducedMotion={prefersReduced}
          onComplete={handlePartComplete}
        />
      </div>
    </div>
  )
}

export default function HeroStats({ stats }: HeroStatsProps) {
  const prefersReduced = Boolean(useReducedMotion())
  const targetsRef = useRef(
    new Map<number, { el: HTMLDivElement; trigger: (delayMs: number) => void }>()
  )
  const triggeredIndicesRef = useRef(new Set<number>())

  const registerObserverTarget = useCallback(
    (index: number, el: HTMLDivElement | null, trigger: (delayMs: number) => void) => {
      if (el) {
        targetsRef.current.set(index, { el, trigger })
      } else {
        targetsRef.current.delete(index)
      }
    },
    []
  )

  useEffect(() => {
    if (prefersReduced || typeof window === 'undefined') {
      return
    }
    if (
      typeof window.matchMedia !== 'function' ||
      !window.matchMedia('(hover: none)').matches ||
      typeof IntersectionObserver !== 'function'
    ) {
      return
    }

    const indexByEl = new Map<Element, number>()
    for (const [index, entry] of targetsRef.current.entries()) {
      indexByEl.set(entry.el, index)
    }
    if (indexByEl.size === 0) {
      return
    }

    const observer = new IntersectionObserver(
      (entries) => {
        const newlyVisible: Array<{ index: number; el: Element }> = []
        for (const entry of entries) {
          if (!entry.isIntersecting || entry.intersectionRatio < TOUCH_INTERSECTION_THRESHOLD) {
            continue
          }
          const idx = indexByEl.get(entry.target)
          if (idx === undefined || triggeredIndicesRef.current.has(idx)) {
            continue
          }
          newlyVisible.push({ index: idx, el: entry.target })
        }

        newlyVisible.sort((a, b) => a.index - b.index)
        for (let order = 0; order < newlyVisible.length; order += 1) {
          const item = newlyVisible[order]
          if (!item) continue
          triggeredIndicesRef.current.add(item.index)
          observer.unobserve(item.el)
          const target = targetsRef.current.get(item.index)
          target?.trigger(order * TOUCH_STAGGER_MS)
        }
      },
      { threshold: TOUCH_INTERSECTION_THRESHOLD }
    )

    for (const [index, entry] of targetsRef.current.entries()) {
      if (!triggeredIndicesRef.current.has(index)) {
        observer.observe(entry.el)
      }
    }

    return () => {
      observer.disconnect()
    }
  }, [prefersReduced, stats])

  if (stats.length === 0) {
    return null
  }

  return (
    <div
      className="hero-stats-row"
      style={{
        display: 'flex',
        gap: 'clamp(32px,6vw,80px)',
        justifyContent: 'center',
        flexWrap: 'wrap',
      }}
    >
      {stats.map((stat, index) => (
        <HeroStatItem
          key={stat.id}
          stat={stat}
          index={index}
          prefersReduced={prefersReduced}
          registerObserverTarget={registerObserverTarget}
        />
      ))}
    </div>
  )
}
