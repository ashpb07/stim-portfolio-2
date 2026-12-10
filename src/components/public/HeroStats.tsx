'use client'

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from 'react'
import { useReducedMotion } from 'framer-motion'
import RollingNumber, { type RollingNumberHandle } from '@/components/public/RollingNumber'
import ScrambleText, { type ScrambleTextHandle } from '@/components/public/ScrambleText'
import { ROLLING_NUMBER_CONFIG, hasNumericDigits } from '@/lib/rolling-number'
import type { PublicHeroStat } from '@/lib/services/public-content'

const LABEL_TOUCH_SCRAMBLE_DELAY_MS = 120
const TOUCH_STAGGER_MS = ROLLING_NUMBER_CONFIG.heroStatRevealStaggerMs
const REVEAL_INTERSECTION_THRESHOLD = ROLLING_NUMBER_CONFIG.heroStatIntersectionThreshold

interface HeroStatsProps {
  stats: PublicHeroStat[]
}

interface HeroStatItemProps {
  stat: PublicHeroStat
  prefersReduced: boolean
  registerObserverTarget: (
    index: number,
    el: HTMLDivElement | null,
    trigger: (delayMs: number, isTouchOnly: boolean) => void
  ) => void
  index: number
}

function HeroStatItem({ stat, prefersReduced, registerObserverTarget, index }: HeroStatItemProps) {
  const itemRef = useRef<HTMLDivElement | null>(null)
  const valueRef = useRef<RollingNumberHandle | null>(null)
  const labelRef = useRef<ScrambleTextHandle | null>(null)
  const hasInitialRollCompletedRef = useRef(!hasNumericDigits(stat.value))
  const [hovered, setHovered] = useState(false)

  useEffect(() => {
    hasInitialRollCompletedRef.current = !hasNumericDigits(stat.value)
  }, [stat.value])

  const handleNumberRollComplete = useCallback(() => {
    hasInitialRollCompletedRef.current = true
  }, [])

  const triggerReveal = useCallback(
    (staggerMs = 0, isTouchOnly = false) => {
      if (prefersReduced) {
        return
      }
      valueRef.current?.play(staggerMs)
      if (isTouchOnly) {
        labelRef.current?.play(staggerMs + LABEL_TOUCH_SCRAMBLE_DELAY_MS)
      }
    },
    [prefersReduced]
  )

  useEffect(() => {
    const el = itemRef.current
    registerObserverTarget(index, el, triggerReveal)
    return () => {
      registerObserverTarget(index, null, triggerReveal)
    }
  }, [index, registerObserverTarget, triggerReveal])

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
    labelRef.current?.play(0)
    if (hasInitialRollCompletedRef.current && !valueRef.current?.isPlaying()) {
      valueRef.current?.play(0)
    }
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
          contain: 'layout',
        }}
      >
        <RollingNumber
          ref={valueRef}
          value={stat.value}
          reducedMotion={prefersReduced}
          announceLive="off"
          staticNonNumeric
          onRollComplete={handleNumberRollComplete}
        />
      </div>
      <div className="hero-stat-label">
        <ScrambleText ref={labelRef} text={stat.label} reducedMotion={prefersReduced} />
      </div>
    </div>
  )
}

export default function HeroStats({ stats }: HeroStatsProps) {
  const prefersReduced = Boolean(useReducedMotion())
  const targetsRef = useRef(
    new Map<
      number,
      { el: HTMLDivElement; trigger: (delayMs: number, isTouchOnly: boolean) => void }
    >()
  )
  const triggeredIndicesRef = useRef(new Set<number>())

  const registerObserverTarget = useCallback(
    (
      index: number,
      el: HTMLDivElement | null,
      trigger: (delayMs: number, isTouchOnly: boolean) => void
    ) => {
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
    if (typeof IntersectionObserver !== 'function') {
      return
    }

    const isTouchOnly =
      typeof window.matchMedia === 'function' && window.matchMedia('(hover: none)').matches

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
          if (!entry.isIntersecting || entry.intersectionRatio < REVEAL_INTERSECTION_THRESHOLD) {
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
          target?.trigger(order * TOUCH_STAGGER_MS, isTouchOnly)
        }
      },
      { threshold: REVEAL_INTERSECTION_THRESHOLD }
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
