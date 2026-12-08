'use client'

import { useEffect, useRef, useState } from 'react'
import { useReducedMotion } from 'framer-motion'
import FadeIn from '@/components/public/FadeIn'
import MediaRenderer from '@/components/public/MediaRenderer'
import type { PublicMarqueeItem } from '@/lib/services/public-content'

interface MarqueeProps {
  items: PublicMarqueeItem[]
}

function Tile({ item, shouldLoad }: { item: PublicMarqueeItem; shouldLoad: boolean }) {
  if (!shouldLoad) {
    return (
      <div
        aria-hidden="true"
        className="mq-tile"
        style={{
          width: 'clamp(280px,28vw,420px)',
          height: 'clamp(180px,18vw,270px)',
          background: '#111114',
          border: '1px solid rgba(255,255,255,0.06)',
        }}
      />
    )
  }

  return (
    <MediaRenderer
      asset={item.asset}
      alt={item.asset.altText || ''}
      width={420}
      height={270}
      className="mq-tile"
      style={{ width: 'clamp(280px,28vw,420px)', height: 'clamp(180px,18vw,270px)' }}
    />
  )
}

export default function Marquee({ items }: MarqueeProps) {
  const ref = useRef<HTMLElement>(null)
  const row1Ref = useRef<HTMLDivElement>(null)
  const row2Ref = useRef<HTMLDivElement>(null)
  const metricsRef = useRef({ top: 0, innerHeight: 900 })
  const [inView, setInView] = useState(false)
  const prefersReduced = useReducedMotion()

  useEffect(() => {
    const el = ref.current
    if (!el || typeof IntersectionObserver === 'undefined') {
      return
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setInView(true)
          observer.disconnect()
        }
      },
      { threshold: 0.35 }
    )
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  // Precompute section position on resize and update row transforms directly on compositor without scroll setState
  useEffect(() => {
    const el = ref.current
    if (!el || prefersReduced || typeof window === 'undefined') return undefined

    const updateRows = () => {
      const { top, innerHeight } = metricsRef.current
      const delta = (window.scrollY - top + innerHeight) * 0.28 - 200
      if (row1Ref.current) {
        row1Ref.current.style.transform = `translate3d(${delta.toFixed(1)}px, 0, 0)`
      }
      if (row2Ref.current) {
        row2Ref.current.style.transform = `translate3d(${(-delta).toFixed(1)}px, 0, 0)`
      }
    }

    const measure = () => {
      metricsRef.current.top = el.getBoundingClientRect().top + window.scrollY
      metricsRef.current.innerHeight = window.innerHeight || 900
      updateRows()
    }

    measure()
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(measure) : null
    ro?.observe(el)
    window.addEventListener('resize', measure, { passive: true })
    window.addEventListener('scroll', updateRows, { passive: true })
    return () => {
      ro?.disconnect()
      window.removeEventListener('resize', measure)
      window.removeEventListener('scroll', updateRows)
    }
  }, [prefersReduced])

  if (items.length === 0) {
    return null
  }

  const row1 = items.filter((item) => item.row === 1)
  const row2 = items.filter((item) => item.row === 2)

  // Only duplicate marquee tiles once visible to reduce initial network payload and main-thread GIF decode
  const row1Loop = inView ? [...row1, ...row1] : row1
  const row2Loop = inView ? [...row2, ...row2] : row2

  return (
    <section
      ref={ref}
      data-nav-theme="dark"
      style={{
        background: 'var(--black)',
        padding: 'clamp(60px,8vw,120px) 0 40px',
        overflow: 'hidden',
      }}
    >
      <FadeIn>
        <div style={{ textAlign: 'center', marginBottom: 48 }}>
          <span className="label">Our Work in Motion</span>
        </div>
      </FadeIn>

      {row1.length > 0 && (
        <div style={{ marginBottom: 12, overflow: 'hidden' }}>
          <div
            ref={row1Ref}
            style={{
              display: 'flex',
              gap: 12,
              width: 'max-content',
              transform: 'translate3d(0px, 0, 0)',
              willChange: prefersReduced ? undefined : 'transform',
            }}
          >
            {row1Loop.map((item, i) => (
              <Tile key={`r1-${item.id}-${i}`} item={item} shouldLoad={inView} />
            ))}
          </div>
        </div>
      )}

      {row2.length > 0 && (
        <div style={{ overflow: 'hidden' }}>
          <div
            ref={row2Ref}
            style={{
              display: 'flex',
              gap: 12,
              width: 'max-content',
              transform: 'translate3d(0px, 0, 0)',
              willChange: prefersReduced ? undefined : 'transform',
            }}
          >
            {row2Loop.map((item, i) => (
              <Tile key={`r2-${item.id}-${i}`} item={item} shouldLoad={inView} />
            ))}
          </div>
        </div>
      )}
    </section>
  )
}
