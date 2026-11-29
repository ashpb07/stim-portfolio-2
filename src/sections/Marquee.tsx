'use client'

import { useEffect, useRef, useState } from 'react'
import Image from 'next/image'
import { useReducedMotion } from 'framer-motion'
import FadeIn from '@/components/public/FadeIn'
import { GIFS_ROW1, GIFS_ROW2 } from '@/data/gifs'

function Tile({ src }: { src: string }) {
  return (
    <Image
      src={src}
      alt=""
      width={420}
      height={270}
      unoptimized
      loading="lazy"
      className="mq-tile"
      style={{ width: 'clamp(280px,28vw,420px)', height: 'clamp(180px,18vw,270px)' }}
    />
  )
}

export default function Marquee() {
  const ref = useRef<HTMLElement>(null)
  const [offset, setOffset] = useState(200)
  const prefersReduced = useReducedMotion()

  useEffect(() => {
    if (prefersReduced) {
      return
    }
    const fn = () => {
      if (!ref.current) return
      const top = ref.current.getBoundingClientRect().top + window.scrollY
      setOffset((window.scrollY - top + window.innerHeight) * 0.28)
    }
    window.addEventListener('scroll', fn, { passive: true })
    fn()
    return () => window.removeEventListener('scroll', fn)
  }, [prefersReduced])

  const activeOffset = prefersReduced ? 200 : offset

  return (
    <section
      ref={ref}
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

      {/* Row 1 — moves right */}
      <div style={{ marginBottom: 12, overflow: 'hidden' }}>
        <div
          style={{
            display: 'flex',
            gap: 12,
            width: 'max-content',
            transform: `translateX(${activeOffset - 200}px)`,
            willChange: 'transform',
          }}
        >
          {[...GIFS_ROW1, ...GIFS_ROW1, ...GIFS_ROW1].map((s, i) => (
            <Tile key={`r1-${i}`} src={s} />
          ))}
        </div>
      </div>

      {/* Row 2 — moves left */}
      <div style={{ overflow: 'hidden' }}>
        <div
          style={{
            display: 'flex',
            gap: 12,
            width: 'max-content',
            transform: `translateX(${-(activeOffset - 200)}px)`,
            willChange: 'transform',
          }}
        >
          {[...GIFS_ROW2, ...GIFS_ROW2, ...GIFS_ROW2].map((s, i) => (
            <Tile key={`r2-${i}`} src={s} />
          ))}
        </div>
      </div>
    </section>
  )
}
