'use client'

import { Fragment, memo, useMemo, useRef, type CSSProperties } from 'react'
import { motion, useReducedMotion, useScroll, useTransform, type MotionValue } from 'framer-motion'

export interface RevealWordPart {
  text: string
  emphasize: boolean
}

export interface RevealWordToken {
  word: string
  parts: RevealWordPart[]
}

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

export function tokenizeRevealWords(
  text: string,
  highlightPhrases: readonly string[] = []
): RevealWordToken[] {
  if (!text) return []

  const cleanPhrases = highlightPhrases
    .map((p) => p.trim())
    .filter(Boolean)
    .sort((a, b) => b.length - a.length)

  const emphRanges: Array<[number, number]> = []
  if (cleanPhrases.length > 0) {
    const pattern = cleanPhrases.map((p) => escapeRegExp(p).replace(/\s+/g, '\\s+')).join('|')
    const phraseRegex = new RegExp(`\\b(?:${pattern})\\b`, 'gi')
    for (const match of text.matchAll(phraseRegex)) {
      if (match.index !== undefined) {
        emphRanges.push([match.index, match.index + match[0].length])
      }
    }
  }

  const tokens: RevealWordToken[] = []
  for (const match of text.matchAll(/\S+/g)) {
    const word = match[0]
    const wordStart = match.index ?? 0
    const wordEnd = wordStart + word.length

    if (emphRanges.length === 0) {
      tokens.push({ word, parts: [{ text: word, emphasize: false }] })
      continue
    }

    const parts: RevealWordPart[] = []
    let cursor = wordStart
    for (const [rStart, rEnd] of emphRanges) {
      if (rEnd <= cursor) continue
      if (rStart >= wordEnd) break
      const segStart = Math.max(cursor, rStart)
      const segEnd = Math.min(wordEnd, rEnd)
      if (segStart > cursor) {
        parts.push({ text: text.slice(cursor, segStart), emphasize: false })
      }
      if (segEnd > segStart) {
        parts.push({ text: text.slice(segStart, segEnd), emphasize: true })
      }
      cursor = segEnd
    }
    if (cursor < wordEnd) {
      parts.push({ text: text.slice(cursor, wordEnd), emphasize: false })
    }

    tokens.push({ word, parts })
  }

  return tokens
}

interface RevealTextProps {
  text: string
  className?: string
  style?: CSSProperties
  highlightPhrases?: readonly string[]
}

interface RevealWordProps {
  token: RevealWordToken
  scrollYProgress: MotionValue<number>
  start: number
  end: number
}

function renderWordParts(parts: readonly RevealWordPart[]) {
  return parts.map((part, idx) =>
    part.emphasize ? (
      <span key={idx} className="reveal-word-emphasis">
        {part.text}
      </span>
    ) : (
      <Fragment key={idx}>{part.text}</Fragment>
    )
  )
}

const RevealWord = memo(function RevealWord({
  token,
  scrollYProgress,
  start,
  end,
}: RevealWordProps) {
  const opacity = useTransform(scrollYProgress, [start, end], [0.12, 1])

  return (
    <motion.span
      className="reveal-word"
      data-reveal-word="true"
      style={{ opacity, willChange: 'opacity' }}
    >
      {renderWordParts(token.parts)}
    </motion.span>
  )
})

export default function RevealText({
  text,
  className,
  style = {},
  highlightPhrases = [],
}: RevealTextProps) {
  const ref = useRef<HTMLParagraphElement>(null)
  const prefersReduced = useReducedMotion()
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ['start 0.85', 'end 0.3'],
  })

  const words = useMemo(() => tokenizeRevealWords(text, highlightPhrases), [text, highlightPhrases])

  if (prefersReduced) {
    return (
      <p
        ref={ref}
        className={className}
        style={{ ...style, color: 'rgba(255,255,255,0.85)', opacity: 1 }}
      >
        {words.map((token, i) => (
          <Fragment key={`${i}-${token.word}`}>
            <span className="reveal-word" data-reveal-word="true">
              {renderWordParts(token.parts)}
            </span>
            {i < words.length - 1 ? ' ' : null}
          </Fragment>
        ))}
      </p>
    )
  }

  const total = words.length

  return (
    <p ref={ref} className={className} style={style}>
      <span className="sr-only" style={{ userSelect: 'none' }}>
        {text}
      </span>
      <span aria-hidden="true">
        {words.map((token, i) => {
          const start = total > 0 ? (i / total) * 0.75 : 0
          const end = Math.min(1, start + 0.18)
          return (
            <Fragment key={`${i}-${token.word}`}>
              <RevealWord token={token} scrollYProgress={scrollYProgress} start={start} end={end} />
              {i < total - 1 ? ' ' : null}
            </Fragment>
          )
        })}
      </span>
    </p>
  )
}
