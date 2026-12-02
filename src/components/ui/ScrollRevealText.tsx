'use client'

import { Fragment, memo, useMemo, type ComponentType, type CSSProperties } from 'react'
import { cubicBezier, motion, useTransform, type MotionValue } from 'framer-motion'

/** Dim base opacity (~25% muted grey) before a word is revealed (tunable) */
export const DIM_OPACITY = 0.25
/** Number of words simultaneously mid-fade across the reveal wave (tunable) */
export const WORD_OVERLAP = 4
/** Short calm progress window for inline icon pop after its preceding word completes */
export const ICON_POP_WINDOW = 0.03

/** Backwards-compatible aliases */
export const SCROLL_REVEAL_DIM_OPACITY = DIM_OPACITY
export const SCROLL_REVEAL_WORD_OVERLAP = WORD_OVERLAP

const REVEAL_EASE = cubicBezier(0.25, 0.1, 0.25, 1)

export interface ParsedRevealSegment {
  kind: 'word' | 'icon'
  value: string
  wordIndex: number
}

/**
 * Deterministically parses a string containing optional `{token}` markers into
 * word and inline-icon segments without any client-only APIs.
 */
export function parseScrollRevealText(raw: string): {
  segments: ParsedRevealSegment[]
  wordCount: number
  plainText: string
} {
  const tokenRegex = /(\{[a-z0-9_-]+\})/gi
  const chunks = raw.split(tokenRegex)
  const segments: ParsedRevealSegment[] = []
  let wordIndex = 0

  for (const chunk of chunks) {
    if (!chunk) continue
    if (chunk.startsWith('{') && chunk.endsWith('}') && chunk.length > 2) {
      const tokenName = chunk.slice(1, -1).toLowerCase()
      segments.push({
        kind: 'icon',
        value: tokenName,
        wordIndex: wordIndex - 1,
      })
      continue
    }

    const words = chunk.trim().split(/\s+/).filter(Boolean)
    for (const word of words) {
      segments.push({
        kind: 'word',
        value: word,
        wordIndex,
      })
      wordIndex += 1
    }
  }

  const plainText = raw
    .replace(/\{[a-z0-9_-]+\}/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim()

  return {
    segments,
    wordCount: wordIndex,
    plainText,
  }
}

/**
 * Computes continuous overlapping per-word scroll ranges inside `[start, end]`:
 * word `i` of `N` starts at `i / (N + overlap)` and ends at `(i + overlap) / (N + overlap)`.
 */
export function computeWordRanges(
  wordCount: number,
  start: number,
  end: number,
  overlap = WORD_OVERLAP
): Array<{ start: number; end: number }> {
  if (wordCount <= 0) return []
  const span = Math.max(0.0001, end - start)
  const safeOverlap = Math.max(0.01, overlap)
  const denom = wordCount + safeOverlap

  return Array.from({ length: wordCount }, (_, i) => ({
    start: start + (span * i) / denom,
    end: start + (span * (i + safeOverlap)) / denom,
  }))
}

interface RevealWordProps {
  word: string
  progress: MotionValue<number>
  wStart: number
  wEnd: number
  dimColor: string
  revealedColor: string
  reducedMotion: boolean
}

const RevealWord = memo(function RevealWord({
  word,
  progress,
  wStart,
  wEnd,
  dimColor,
  revealedColor,
  reducedMotion,
}: RevealWordProps) {
  const color = useTransform(progress, [wStart, wEnd], [dimColor, revealedColor], {
    ease: REVEAL_EASE,
  })

  if (reducedMotion) {
    return (
      <span className="scroll-reveal-word" style={{ color: revealedColor }}>
        {word}
      </span>
    )
  }

  return (
    <motion.span
      className="scroll-reveal-word"
      style={{
        color,
        willChange: 'color, opacity',
      }}
    >
      {word}
    </motion.span>
  )
})

interface RevealIconSlotProps {
  IconComponent: ComponentType
  progress: MotionValue<number>
  popStart: number
  popEnd: number
  reducedMotion: boolean
}

const SLOT_STYLE: CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  width: '0.85em',
  height: '0.85em',
  marginInline: '0.25em',
  verticalAlign: '-0.12em',
  flexShrink: 0,
}

const RevealIconSlot = memo(function RevealIconSlot({
  IconComponent,
  progress,
  popStart,
  popEnd,
  reducedMotion,
}: RevealIconSlotProps) {
  const safeEnd = Math.max(popStart + 0.005, popEnd)
  const opacity = useTransform(progress, [popStart, safeEnd], [0, 1], {
    ease: REVEAL_EASE,
  })
  const scale = useTransform(progress, [popStart, safeEnd], [0.7, 1], {
    ease: REVEAL_EASE,
  })

  if (reducedMotion) {
    return (
      <span
        className="scroll-reveal-icon-slot"
        data-icon-slot="true"
        aria-hidden="true"
        style={SLOT_STYLE}
      >
        <IconComponent />
      </span>
    )
  }

  return (
    <span
      className="scroll-reveal-icon-slot"
      data-icon-slot="true"
      aria-hidden="true"
      style={SLOT_STYLE}
    >
      <motion.span
        style={{
          display: 'inline-flex',
          width: '100%',
          height: '100%',
          opacity,
          scale,
          willChange: 'transform, opacity',
        }}
      >
        <IconComponent />
      </motion.span>
    </span>
  )
})

export interface ScrollRevealTextProps {
  text?: string
  children?: string
  progress: MotionValue<number>
  start: number
  end: number
  icons?: Record<string, ComponentType>
  className?: string
  style?: CSSProperties
  dimOpacity?: number
  wordOverlap?: number
  revealedColor?: string
  reducedMotion?: boolean
}

const ScrollRevealText = memo(function ScrollRevealText({
  text,
  children,
  progress,
  start,
  end,
  icons = {},
  className,
  style,
  dimOpacity = DIM_OPACITY,
  wordOverlap = WORD_OVERLAP,
  revealedColor = 'rgba(255, 255, 255, 1)',
  reducedMotion = false,
}: ScrollRevealTextProps) {
  const raw = text ?? (typeof children === 'string' ? children : '')

  const { segments, wordCount } = useMemo(() => parseScrollRevealText(raw), [raw])

  const ranges = useMemo(
    () => computeWordRanges(wordCount, start, end, wordOverlap),
    [wordCount, start, end, wordOverlap]
  )

  const dimColor = `rgba(255, 255, 255, ${dimOpacity})`

  return (
    <span
      className={className}
      style={{
        display: 'inline',
        color: revealedColor,
        ...style,
      }}
    >
      {segments.map((seg, idx) => {
        const nextSeg = segments[idx + 1]
        const isFollowedByIcon = Boolean(nextSeg?.kind === 'icon' && icons[nextSeg.value])

        if (seg.kind === 'word') {
          const range = ranges[seg.wordIndex] ?? { start, end }
          return (
            <Fragment key={`w-${idx}-${seg.value}`}>
              <RevealWord
                word={seg.value}
                progress={progress}
                wStart={range.start}
                wEnd={range.end}
                dimColor={dimColor}
                revealedColor={revealedColor}
                reducedMotion={reducedMotion}
              />
              {!isFollowedByIcon && nextSeg ? ' ' : null}
            </Fragment>
          )
        }

        const IconComponent = icons[seg.value]
        if (!IconComponent) return null

        const prevRange =
          seg.wordIndex >= 0 && ranges[seg.wordIndex]
            ? ranges[seg.wordIndex]!
            : { start, end: start }
        const popStart = prevRange.end
        const popDuration = Math.max(0.005, Math.min(ICON_POP_WINDOW, end - popStart))
        const popEnd = Math.min(end, popStart + popDuration)

        return (
          <Fragment key={`i-${idx}-${seg.value}`}>
            <RevealIconSlot
              IconComponent={IconComponent}
              progress={progress}
              popStart={popStart}
              popEnd={popEnd}
              reducedMotion={reducedMotion}
            />
            {nextSeg ? ' ' : null}
          </Fragment>
        )
      })}
    </span>
  )
})

export default ScrollRevealText
