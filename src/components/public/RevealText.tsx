'use client'

import { useRef } from 'react'
import type { CSSProperties } from 'react'
import { motion, useReducedMotion, useScroll, useTransform, type MotionValue } from 'framer-motion'

interface RevealTextProps {
  text: string
  style?: CSSProperties
}

interface CharProps {
  ch: string
  scrollYProgress: MotionValue<number>
  s: number
  e: number
}

function Char({ ch, scrollYProgress, s, e }: CharProps) {
  const opacity = useTransform(scrollYProgress, [s, e], [0.12, 1])
  const glyph = ch === ' ' ? '\u00A0' : ch
  return (
    <span style={{ position: 'relative', display: 'inline-block' }}>
      <span style={{ visibility: 'hidden' }}>{glyph}</span>
      <motion.span style={{ position: 'absolute', left: 0, top: 0, opacity }}>{glyph}</motion.span>
    </span>
  )
}

export default function RevealText({ text, style = {} }: RevealTextProps) {
  const ref = useRef<HTMLParagraphElement>(null)
  const prefersReduced = useReducedMotion()
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ['start 0.85', 'end 0.3'],
  })

  if (prefersReduced) {
    return (
      <p ref={ref} style={{ ...style, color: 'rgba(255,255,255,0.85)' }}>
        {text}
      </p>
    )
  }

  return (
    <p ref={ref} style={style}>
      <span className="sr-only">{text}</span>
      <span aria-hidden="true">
        {text.split('').map((ch, i) => {
          const n = text.length
          const s = (i / n) * 0.75
          const e = s + 0.18
          return <Char key={i} ch={ch} scrollYProgress={scrollYProgress} s={s} e={e} />
        })}
      </span>
    </p>
  )
}
