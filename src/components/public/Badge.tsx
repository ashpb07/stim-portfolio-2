'use client'

import { Fragment, useEffect, useState, type CSSProperties } from 'react'
import { useReducedMotion } from 'framer-motion'

export interface BadgeProps {
  text: string
  className?: string
  style?: CSSProperties
}

export function splitBadgeSegments(raw: string): string[] {
  return raw
    .split(/\s*[·•]\s*/)
    .map((part) => part.trim())
    .filter(Boolean)
}

/**
 * Designed pill eyebrow badge with pulsing blue status dot, CSS dot separators
 * hidden from screen readers, one-shot intro rise + highlight sweep, and
 * single clean readable text string for assistive technology.
 */
export default function Badge({ text, className, style }: BadgeProps) {
  const framerReduced = useReducedMotion()
  const [mediaReduced, setMediaReduced] = useState(false)

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return
    const mql = window.matchMedia('(prefers-reduced-motion: reduce)')
    const sync = () => setMediaReduced(mql.matches)
    sync()
    mql.addEventListener?.('change', sync)
    return () => mql.removeEventListener?.('change', sync)
  }, [])

  const prefersReduced = Boolean(framerReduced) || mediaReduced
  const segments = splitBadgeSegments(text)
  if (segments.length === 0) return null

  const rootClassName = [
    'hero-badge',
    prefersReduced ? '' : 'hero-badge--animated',
    className ?? '',
  ]
    .filter(Boolean)
    .join(' ')

  return (
    <span className={rootClassName} style={style}>
      <span className="hero-badge-dot" aria-hidden="true" />
      <span className="hero-badge-words">
        {segments.map((segment, idx) => (
          <Fragment key={`${segment}-${idx}`}>
            {idx > 0 ? (
              <>
                {' '}
                <span className="hero-badge-sep" aria-hidden="true" />
              </>
            ) : null}
            <span
              className="hero-badge-word"
              style={{ '--badge-word-index': idx } as CSSProperties}
            >
              {segment}
            </span>
          </Fragment>
        ))}
      </span>
    </span>
  )
}
