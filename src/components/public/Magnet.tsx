'use client'

import { useState, useEffect, useRef, useCallback } from 'react'
import type { ReactNode } from 'react'
import { useReducedMotion } from 'framer-motion'

interface MagnetProps {
  children: ReactNode
  strength?: number
}

export default function Magnet({ children, strength = 4 }: MagnetProps) {
  const ref = useRef<HTMLDivElement>(null)
  const [pos, setPos] = useState({ x: 0, y: 0 })
  const [active, setActive] = useState(false)
  const prefersReduced = useReducedMotion()

  const onMove = useCallback(
    (e: MouseEvent) => {
      if (!ref.current) return
      const r = ref.current.getBoundingClientRect()
      const cx = r.left + r.width / 2
      const cy = r.top + r.height / 2
      const dx = e.clientX - cx
      const dy = e.clientY - cy
      const dist = Math.hypot(dx, dy)
      const range = Math.max(r.width, r.height) * 0.85

      if (dist < range) {
        setActive(true)
        setPos({ x: dx / strength, y: dy / strength })
      } else {
        setActive(false)
        setPos({ x: 0, y: 0 })
      }
    },
    [strength]
  )

  useEffect(() => {
    if (prefersReduced) return
    if (typeof window !== 'undefined' && !window.matchMedia('(pointer: fine)').matches) return
    window.addEventListener('mousemove', onMove, { passive: true })
    return () => window.removeEventListener('mousemove', onMove)
  }, [onMove, prefersReduced])

  return (
    <div
      ref={ref}
      style={{
        display: 'inline-block',
        willChange: prefersReduced ? undefined : 'transform',
        transform: prefersReduced ? undefined : `translate3d(${pos.x}px, ${pos.y}px, 0)`,
        transition: active
          ? 'transform 0.25s cubic-bezier(0.22,1,0.36,1)'
          : 'transform 0.5s cubic-bezier(0.22,1,0.36,1)',
      }}
    >
      {children}
    </div>
  )
}
