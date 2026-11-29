'use client'

import { useEffect, useRef, useState } from 'react'
import type { CSSProperties, ReactNode } from 'react'
import { motion, useReducedMotion } from 'framer-motion'

interface FadeInProps {
  children: ReactNode
  delay?: number
  duration?: number
  y?: number
  x?: number
  style?: CSSProperties
  className?: string
}

export default function FadeIn({
  children,
  delay = 0,
  duration = 0.7,
  y = 24,
  x = 0,
  style = {},
  className = '',
}: FadeInProps) {
  const ref = useRef<HTMLDivElement>(null)
  const [vis, setVis] = useState(false)
  const prefersReduced = useReducedMotion()

  useEffect(() => {
    if (prefersReduced) {
      return
    }
    const el = ref.current
    if (!el) return
    const obs = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) {
          setVis(true)
          obs.disconnect()
        }
      },
      { rootMargin: '0px 0px -60px 0px', threshold: 0 }
    )
    obs.observe(el)
    return () => obs.disconnect()
  }, [prefersReduced])

  return (
    <motion.div
      ref={ref}
      className={className}
      style={style}
      initial={prefersReduced ? false : { opacity: 0, y, x }}
      animate={vis || prefersReduced ? { opacity: 1, y: 0, x: 0 } : {}}
      transition={prefersReduced ? { duration: 0 } : { duration, delay, ease: [0.22, 1, 0.36, 1] }}
    >
      {children}
    </motion.div>
  )
}
