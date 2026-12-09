'use client'

import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  type CSSProperties,
} from 'react'
import {
  SCRAMBLE_CONFIG,
  createScrambleSession,
  splitGraphemes,
  type ScrambleConfig,
  type ScrambleSession,
} from '@/lib/scramble'

export interface ScrambleTextHandle {
  play(delayMs?: number): boolean
  isAnimating(): boolean
  finish(): void
}

export interface ScrambleTextProps {
  text: string
  className?: string
  style?: CSSProperties
  config?: ScrambleConfig
  reducedMotion?: boolean
  onComplete?: () => void
}

interface ActiveScrambleEntry {
  targetText: string
  delayMs: number
  startAtMs: number
  mounted: boolean
  session: ScrambleSession | null
  lastRendered: string | null
  slotNodes: Text[]
  savedLetterSpacing: string
  savedWhiteSpace: string
  element: HTMLSpanElement
  config: ScrambleConfig
  reducedMotion: boolean
  onComplete?: () => void
}

const WHITESPACE_RE = /^\s+$/u

const activeEntries = new Set<ActiveScrambleEntry>()
let rafId: number | null = null
let visibilityListenerAttached = false

function restoreElement(entry: ActiveScrambleEntry): void {
  const el = entry.element
  el.style.letterSpacing = entry.savedLetterSpacing
  el.style.whiteSpace = entry.savedWhiteSpace
  if (el.textContent !== entry.targetText) {
    el.textContent = entry.targetText
  }
  entry.slotNodes = []
  entry.mounted = false
  entry.session = null
  entry.lastRendered = null
}

function finishEntry(entry: ActiveScrambleEntry, notify: boolean): void {
  if (!activeEntries.has(entry)) {
    return
  }
  activeEntries.delete(entry)
  restoreElement(entry)
  if (activeEntries.size === 0) {
    stopCoordinator()
  }
  if (notify) {
    entry.onComplete?.()
  }
}

function handleVisibilityChange(): void {
  if (typeof document !== 'undefined' && document.hidden) {
    const snapshot = Array.from(activeEntries)
    for (const entry of snapshot) {
      finishEntry(entry, true)
    }
  }
}

function stopCoordinator(): void {
  if (rafId !== null && typeof cancelAnimationFrame === 'function') {
    cancelAnimationFrame(rafId)
    rafId = null
  }
  if (visibilityListenerAttached && typeof document !== 'undefined') {
    document.removeEventListener('visibilitychange', handleVisibilityChange)
    visibilityListenerAttached = false
  }
}

function measureSegmentWidths(el: HTMLElement, segments: readonly string[]): number[] | null {
  const textNode = el.firstChild
  if (!textNode || textNode.nodeType !== Node.TEXT_NODE) {
    return null
  }
  if (typeof document === 'undefined' || typeof document.createRange !== 'function') {
    return null
  }

  const range = document.createRange()
  const rects: Array<DOMRect | null> = new Array<DOMRect | null>(segments.length)
  let offset = 0

  // Single layout read across all grapheme boundaries before any DOM mutation.
  for (let i = 0; i < segments.length; i += 1) {
    const seg = segments[i] ?? ''
    const end = offset + seg.length
    try {
      range.setStart(textNode, offset)
      range.setEnd(textNode, end)
      const clientRects = range.getClientRects()
      const rect = clientRects.length > 0 ? clientRects[0] : range.getBoundingClientRect()
      rects[i] = rect ?? null
    } catch {
      rects[i] = null
    }
    offset = end
  }

  const widths = new Array<number>(segments.length)
  let hasMeasuredWidth = false

  for (let i = 0; i < segments.length; i += 1) {
    const current = rects[i]
    if (!current || current.width <= 0) {
      widths[i] = 0
      continue
    }
    hasMeasuredWidth = true
    const next = i + 1 < segments.length ? rects[i + 1] : null
    if (
      next &&
      next.width > 0 &&
      Math.abs(next.top - current.top) <= Math.max(4, current.height * 0.5)
    ) {
      const advance = next.left - current.left
      widths[i] = advance > 0 ? advance : current.width
    } else {
      widths[i] = current.width
    }
  }

  return hasMeasuredWidth ? widths : null
}

function mountEntrySlots(entry: ActiveScrambleEntry, startNowMs: number): boolean {
  const segments = splitGraphemes(entry.targetText)
  if (segments.length === 0) {
    return false
  }

  const el = entry.element
  entry.savedLetterSpacing = el.style.letterSpacing
  entry.savedWhiteSpace = el.style.whiteSpace
  if (el.textContent !== entry.targetText) {
    el.textContent = entry.targetText
  }

  const widths = measureSegmentWidths(el, segments)
  const session = createScrambleSession(entry.targetText, {
    config: entry.config,
    reducedMotion: entry.reducedMotion,
    startTimeMs: startNowMs,
  })

  if (session.durationMs <= 0) {
    return false
  }

  const initialFrame = session.frameAt(0)
  const fragment = document.createDocumentFragment()
  const slotNodes: Text[] = []

  // Replace inline text with fixed-width centered slots outside the rAF tick updates.
  for (let i = 0; i < segments.length; i += 1) {
    const targetSeg = segments[i] ?? ''
    const displaySeg = initialFrame.segments[i] ?? targetSeg
    const slotText = document.createTextNode(displaySeg)

    if (WHITESPACE_RE.test(targetSeg) && widths?.[i] === 0) {
      fragment.appendChild(slotText)
      slotNodes.push(slotText)
      continue
    }

    const span = document.createElement('span')
    const measuredWidth = widths?.[i] ?? 0
    if (measuredWidth > 0) {
      span.style.display = 'inline-block'
      span.style.width = `${measuredWidth.toFixed(3)}px`
      span.style.textAlign = 'center'
    }
    span.appendChild(slotText)
    fragment.appendChild(span)
    slotNodes.push(slotText)
  }

  if (widths !== null) {
    el.style.letterSpacing = '0px'
  }
  el.style.whiteSpace = 'pre'
  el.replaceChildren(fragment)

  entry.session = session
  entry.slotNodes = slotNodes
  entry.lastRendered = initialFrame.text
  entry.mounted = true
  return true
}

function stepEntry(entry: ActiveScrambleEntry, nowMs: number): void {
  if (!entry.mounted) {
    if (nowMs < entry.startAtMs) {
      return
    }
    const mounted = mountEntrySlots(entry, entry.startAtMs)
    if (!mounted) {
      finishEntry(entry, true)
      return
    }
  }

  const session = entry.session
  if (!session) {
    finishEntry(entry, true)
    return
  }

  const frame = session.frameAt(nowMs - entry.startAtMs)
  if (frame.isComplete) {
    finishEntry(entry, true)
    return
  }

  if (frame.text === entry.lastRendered) {
    return
  }

  entry.lastRendered = frame.text
  for (let i = 0; i < entry.slotNodes.length; i += 1) {
    const textNode = entry.slotNodes[i]
    const nextChar = frame.segments[i]
    if (textNode && nextChar !== undefined && textNode.data !== nextChar) {
      textNode.data = nextChar
    }
  }
}

function tickCoordinator(): void {
  rafId = null
  const nowMs = performance.now()
  const snapshot = Array.from(activeEntries)
  for (const entry of snapshot) {
    stepEntry(entry, nowMs)
  }
  if (activeEntries.size > 0 && typeof requestAnimationFrame === 'function') {
    rafId = requestAnimationFrame(tickCoordinator)
  } else if (activeEntries.size === 0) {
    stopCoordinator()
  }
}

function scheduleEntry(entry: ActiveScrambleEntry): boolean {
  if (entry.targetText.length === 0 || entry.reducedMotion) {
    return false
  }
  if (activeEntries.has(entry)) {
    return false
  }

  const nowMs = typeof performance !== 'undefined' ? performance.now() : Date.now()
  entry.startAtMs = nowMs + Math.max(0, entry.delayMs)
  entry.mounted = false
  entry.session = null
  entry.lastRendered = null

  if (entry.delayMs <= 0) {
    const started = mountEntrySlots(entry, entry.startAtMs)
    if (!started) {
      return false
    }
  }

  activeEntries.add(entry)
  if (!visibilityListenerAttached && typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', handleVisibilityChange)
    visibilityListenerAttached = true
  }
  if (rafId === null && typeof requestAnimationFrame === 'function') {
    rafId = requestAnimationFrame(tickCoordinator)
  }
  return true
}

const ScrambleText = forwardRef<ScrambleTextHandle, ScrambleTextProps>(function ScrambleText(
  {
    text,
    className,
    style,
    config = SCRAMBLE_CONFIG,
    reducedMotion = false,
    onComplete,
  }: ScrambleTextProps,
  ref
) {
  const displayRef = useRef<HTMLSpanElement | null>(null)
  const entryRef = useRef<ActiveScrambleEntry | null>(null)
  const onCompleteRef = useRef(onComplete)

  useEffect(() => {
    onCompleteRef.current = onComplete
  }, [onComplete])

  const stop = useCallback((notify: boolean) => {
    const current = entryRef.current
    if (current) {
      finishEntry(current, notify)
      entryRef.current = null
    }
  }, [])

  useEffect(() => {
    const el = displayRef.current
    if (entryRef.current) {
      finishEntry(entryRef.current, false)
      entryRef.current = null
    }
    if (el) {
      el.style.letterSpacing = ''
      el.style.whiteSpace = ''
      el.textContent = text
    }
  }, [text, reducedMotion])

  useEffect(() => {
    return () => {
      if (entryRef.current) {
        finishEntry(entryRef.current, false)
        entryRef.current = null
      }
    }
  }, [])

  useImperativeHandle(
    ref,
    () => ({
      play(delayMs = 0): boolean {
        if (text.length === 0 || reducedMotion) {
          return false
        }
        const el = displayRef.current
        if (!el) {
          return false
        }
        if (entryRef.current && activeEntries.has(entryRef.current)) {
          return false
        }

        const entry: ActiveScrambleEntry = {
          targetText: text,
          delayMs,
          startAtMs: 0,
          mounted: false,
          session: null,
          lastRendered: null,
          slotNodes: [],
          savedLetterSpacing: el.style.letterSpacing,
          savedWhiteSpace: el.style.whiteSpace,
          element: el,
          config,
          reducedMotion,
          onComplete: () => {
            if (entryRef.current === entry) {
              entryRef.current = null
            }
            onCompleteRef.current?.()
          },
        }
        entryRef.current = entry
        const scheduled = scheduleEntry(entry)
        if (!scheduled) {
          entryRef.current = null
        }
        return scheduled
      },
      isAnimating(): boolean {
        return entryRef.current !== null && activeEntries.has(entryRef.current)
      },
      finish(): void {
        stop(false)
      },
    }),
    [text, reducedMotion, config, stop]
  )

  if (text.length === 0) {
    return null
  }

  return (
    <span className={className} style={style}>
      <span className="sr-only">{text}</span>
      <span ref={displayRef} aria-hidden="true">
        {text}
      </span>
    </span>
  )
})

export default ScrambleText
