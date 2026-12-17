'use client'

import { useEffect, useRef, type CSSProperties, type ReactNode } from 'react'
import { useReducedMotion } from 'framer-motion'

interface FadeInProps {
  children: ReactNode
  as?: 'div' | 'span'
  delay?: number
  duration?: number
  y?: number
  x?: number
  style?: CSSProperties
  className?: string
}

export default function FadeIn({
  children,
  as: Tag = 'div',
  delay = 0,
  duration = 0.7,
  y = 24,
  x = 0,
  style = {},
  className = '',
}: FadeInProps) {
  const ref = useRef<HTMLElement>(null)
  const prefersReduced = useReducedMotion()

  useEffect(() => {
    const el = ref.current
    if (!el) return undefined
    if (prefersReduced || typeof IntersectionObserver === 'undefined') {
      el.setAttribute('data-fade', 'shown')
      return undefined
    }

    const obs = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) {
          el.setAttribute('data-fade', 'shown')
          obs.disconnect()
        }
      },
      { rootMargin: '0px 0px -60px 0px', threshold: 0 }
    )
    obs.observe(el)
    return () => obs.disconnect()
  }, [prefersReduced])

  const cssVars = {
    '--fade-x': `${x}px`,
    '--fade-y': `${y}px`,
    '--fade-dur': `${duration}s`,
    '--fade-delay': `${delay}s`,
    ...style,
  } as CSSProperties

  return (
    <Tag
      ref={ref as React.RefObject<HTMLDivElement>}
      className={className ? `fade-in-reveal ${className}` : 'fade-in-reveal'}
      data-fade={prefersReduced ? 'shown' : 'wait'}
      style={cssVars}
    >
      {children}
    </Tag>
  )
}
