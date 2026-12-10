'use client'

import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
} from 'react'
import {
  DIGIT_REEL_VALUES,
  ROLLING_NUMBER_CONFIG,
  alignNumberSlots,
  hasNumericDigits,
  type NumberSlot,
} from '@/lib/rolling-number'

interface DigitWidthMap {
  digits: number[]
  rowHeight: number
}

function measureFontMetrics(hostEl: HTMLElement): DigitWidthMap | null {
  if (typeof document === 'undefined' || typeof window === 'undefined') return null
  const probe = document.createElement('span')
  probe.setAttribute('aria-hidden', 'true')
  probe.style.position = 'absolute'
  probe.style.visibility = 'hidden'
  probe.style.pointerEvents = 'none'
  probe.style.whiteSpace = 'pre'
  probe.style.left = '0'
  probe.style.top = '0'

  const digitSpans: HTMLSpanElement[] = []
  for (let d = 0; d <= 9; d += 1) {
    const s = document.createElement('span')
    s.style.display = 'inline-block'
    s.textContent = String(d)
    probe.appendChild(s)
    digitSpans.push(s)
  }

  hostEl.appendChild(probe)
  const hostRect = hostEl.getBoundingClientRect()
  const computedLineHeight = Number.parseFloat(window.getComputedStyle(hostEl).lineHeight)
  const digits = digitSpans.map((s) => s.getBoundingClientRect().width)
  const probeHeight = digitSpans[0]?.getBoundingClientRect().height ?? 0
  hostEl.removeChild(probe)

  const valid = digits.some((w) => w > 0)
  if (!valid) return null

  const rowHeight =
    Number.isFinite(computedLineHeight) && computedLineHeight > 0
      ? computedLineHeight
      : hostRect.height > 0
        ? hostRect.height
        : probeHeight

  return {
    digits,
    rowHeight,
  }
}

function readCurrentTranslateY(el: HTMLElement): number | null {
  if (typeof window === 'undefined' || typeof DOMMatrixReadOnly === 'undefined') return null
  const transform = window.getComputedStyle(el).transform
  if (!transform || transform === 'none') return null
  try {
    const matrix = new DOMMatrixReadOnly(transform)
    return Number.isFinite(matrix.m42) ? matrix.m42 : null
  } catch {
    return null
  }
}

export interface RollingTextLineProps {
  text: string
  direction?: 1 | -1
  className?: string
  style?: CSSProperties
  reducedMotion?: boolean
  ariaHidden?: boolean
}

export function RollingTextLine({
  text,
  direction = 1,
  className,
  style,
  reducedMotion = false,
  ariaHidden = false,
}: RollingTextLineProps) {
  const hostRef = useRef<HTMLSpanElement | null>(null)
  const oldRef = useRef<HTMLSpanElement | null>(null)
  const newRef = useRef<HTMLSpanElement | null>(null)
  const animsRef = useRef<Animation[]>([])
  const prevTextRef = useRef<string>(text)

  const [transition, setTransition] = useState<{
    from: string
    to: string
    dir: 1 | -1
    heightPx: number
    runId: number
  } | null>(null)
  const runCounterRef = useRef(0)

  useEffect(() => {
    const prev = prevTextRef.current
    if (prev === text) return
    prevTextRef.current = text

    if (
      reducedMotion ||
      typeof Element === 'undefined' ||
      typeof hostRef.current?.animate !== 'function'
    ) {
      setTransition(null)
      return
    }

    const rect = hostRef.current.getBoundingClientRect()
    runCounterRef.current += 1
    setTransition({
      from: prev,
      to: text,
      dir: direction,
      heightPx: rect.height > 0 ? rect.height : 0,
      runId: runCounterRef.current,
    })
  }, [text, direction, reducedMotion])

  useLayoutEffect(() => {
    if (!transition) return undefined
    const oldEl = oldRef.current
    const newEl = newRef.current
    if (
      !oldEl ||
      !newEl ||
      typeof oldEl.animate !== 'function' ||
      typeof newEl.animate !== 'function'
    ) {
      setTransition(null)
      return undefined
    }

    const offsetPct = 110 * transition.dir
    const easing = 'cubic-bezier(0.22, 1, 0.36, 1)'
    const duration = ROLLING_NUMBER_CONFIG.captionRollDurationMs

    const outAnim = oldEl.animate(
      [
        { transform: 'translate3d(0, 0%, 0)', opacity: 1 },
        { transform: `translate3d(0, ${-offsetPct}%, 0)`, opacity: 0 },
      ],
      { duration, easing, fill: 'both' }
    )

    const inAnim = newEl.animate(
      [
        { transform: `translate3d(0, ${offsetPct}%, 0)`, opacity: 0 },
        { transform: 'translate3d(0, 0%, 0)', opacity: 1 },
      ],
      { duration, easing, fill: 'both' }
    )

    animsRef.current = [outAnim, inAnim]
    const currentRunId = transition.runId

    let cancelled = false
    Promise.all([outAnim.finished, inAnim.finished])
      .then(() => {
        if (cancelled || runCounterRef.current !== currentRunId) return
        outAnim.cancel()
        inAnim.cancel()
        animsRef.current = []
        setTransition(null)
      })
      .catch(() => {
        // Animation cancelled on rapid toggle or unmount
      })

    return () => {
      cancelled = true
      for (const a of animsRef.current) {
        a.cancel()
      }
      animsRef.current = []
    }
  }, [transition])

  if (!transition) {
    return (
      <span ref={hostRef} className={className} style={style} aria-hidden={ariaHidden || undefined}>
        {text}
      </span>
    )
  }

  return (
    <span
      ref={hostRef}
      className={className}
      aria-hidden={ariaHidden || undefined}
      style={{
        ...style,
        position: 'relative',
        display: 'inline-block',
        verticalAlign: 'baseline',
        clipPath: 'inset(0)',
        height: transition.heightPx > 0 ? `${transition.heightPx}px` : undefined,
      }}
    >
      <span
        ref={oldRef}
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          top: 0,
          display: 'block',
          whiteSpace: 'nowrap',
        }}
      >
        {transition.from}
      </span>
      <span ref={newRef} style={{ display: 'block', whiteSpace: 'nowrap' }}>
        {transition.to}
      </span>
    </span>
  )
}

export interface RollingNumberHandle {
  play: (delayMs?: number) => boolean
  isPlaying: () => boolean
}

export interface RollingNumberProps {
  value: string
  className?: string
  style?: CSSProperties
  direction?: 1 | -1
  reducedMotion?: boolean
  triggerReveal?: boolean
  revealDelayMs?: number
  announceLive?: 'polite' | 'off'
  staticNonNumeric?: boolean
  onRollComplete?: () => void
}

interface ActiveRollState {
  runId: number
  targetText: string
  slots: NumberSlot[]
  metrics: DigitWidthMap
  midFlightStarts: Map<string, number>
  enteredReady: boolean
}

const RollingNumber = forwardRef<RollingNumberHandle, RollingNumberProps>(function RollingNumber(
  {
    value,
    className,
    style,
    direction = 1,
    reducedMotion = false,
    triggerReveal = false,
    revealDelayMs = 0,
    announceLive = 'polite',
    staticNonNumeric = false,
    onRollComplete,
  },
  ref
) {
  const hostRef = useRef<HTMLSpanElement | null>(null)
  const reelRefs = useRef(new Map<string, HTMLSpanElement>())
  const animsRef = useRef<Animation[]>([])
  const runIdRef = useRef(0)
  const prevValueRef = useRef<string>(value)
  const hasRevealedRef = useRef(false)
  const revealTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const pendingDelayTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const onRollCompleteRef = useRef(onRollComplete)
  useEffect(() => {
    onRollCompleteRef.current = onRollComplete
  }, [onRollComplete])

  const [activeRoll, setActiveRoll] = useState<ActiveRollState | null>(null)
  const effectiveRoll = reducedMotion ? null : activeRoll

  const activeRollRef = useRef<ActiveRollState | null>(null)
  useEffect(() => {
    activeRollRef.current = activeRoll
  }, [activeRoll])

  const startDigitRollRef = useRef<
    (prevText: string | null, nextText: string, mode: 'toggle' | 'reveal') => boolean
  >(() => false)

  useEffect(() => {
    startDigitRollRef.current = (prevText, nextText, mode) => {
      const hostEl = hostRef.current
      if (
        reducedMotion ||
        !hostEl ||
        typeof Element === 'undefined' ||
        typeof hostEl.animate !== 'function' ||
        !hasNumericDigits(nextText) ||
        (prevText !== null && !hasNumericDigits(prevText))
      ) {
        setActiveRoll(null)
        return false
      }

      const currentActive = activeRollRef.current
      const midFlightStarts = new Map<string, number>()
      if (currentActive) {
        const stridePx = Math.ceil(currentActive.metrics.rowHeight * 1.32)
        const centerOffsetPx = (currentActive.metrics.rowHeight - stridePx) / 2
        for (const [slotKey, reelEl] of reelRefs.current.entries()) {
          const ty = readCurrentTranslateY(reelEl)
          if (ty !== null && stridePx > 0) {
            const floatIndex = -(ty - centerOffsetPx) / stridePx
            if (Number.isFinite(floatIndex)) {
              midFlightStarts.set(slotKey, floatIndex)
            }
          }
        }
        for (const anim of animsRef.current) {
          anim.cancel()
        }
        animsRef.current = []
      }

      const metrics = currentActive?.metrics ?? measureFontMetrics(hostEl)
      if (!metrics || metrics.rowHeight <= 0) {
        setActiveRoll(null)
        return false
      }

      const slots = alignNumberSlots(prevText, nextText, mode)
      const hasMotion = slots.some(
        (s) => (s.kind === 'digit' && (s.shouldRoll || s.isEntering)) || s.kind === 'exiting-digit'
      )
      if (!hasMotion) {
        setActiveRoll(null)
        return false
      }

      runIdRef.current += 1
      setActiveRoll({
        runId: runIdRef.current,
        targetText: nextText,
        slots,
        metrics,
        midFlightStarts,
        enteredReady: false,
      })
      return true
    }
  })

  useImperativeHandle(
    ref,
    () => ({
      isPlaying: () => activeRollRef.current !== null || pendingDelayTimerRef.current !== null,
      play: (delayMs = 0) => {
        if (
          reducedMotion ||
          !hasNumericDigits(value) ||
          activeRollRef.current !== null ||
          pendingDelayTimerRef.current !== null
        ) {
          return false
        }
        hasRevealedRef.current = true
        if (delayMs > 0) {
          pendingDelayTimerRef.current = setTimeout(() => {
            pendingDelayTimerRef.current = null
            startDigitRollRef.current(null, value, 'reveal')
          }, delayMs)
          return true
        }
        return startDigitRollRef.current(null, value, 'reveal')
      },
    }),
    [reducedMotion, value]
  )

  // Trigger toggle roll when `value` changes
  useEffect(() => {
    const prev = prevValueRef.current
    if (prev === value) return
    prevValueRef.current = value
    hasRevealedRef.current = true
    if (revealTimerRef.current) {
      clearTimeout(revealTimerRef.current)
      revealTimerRef.current = null
    }
    if (pendingDelayTimerRef.current) {
      clearTimeout(pendingDelayTimerRef.current)
      pendingDelayTimerRef.current = null
    }
    startDigitRollRef.current(prev, value, 'toggle')
  }, [value])

  // Trigger one-time scroll reveal when configured via triggerReveal
  useEffect(() => {
    if (!triggerReveal || hasRevealedRef.current || reducedMotion) return
    hasRevealedRef.current = true
    if (!hasNumericDigits(value)) return

    if (revealDelayMs > 0) {
      revealTimerRef.current = setTimeout(() => {
        revealTimerRef.current = null
        startDigitRollRef.current(null, value, 'reveal')
      }, revealDelayMs)
    } else {
      startDigitRollRef.current(null, value, 'reveal')
    }

    return () => {
      if (revealTimerRef.current) {
        clearTimeout(revealTimerRef.current)
        revealTimerRef.current = null
      }
    }
  }, [triggerReveal, revealDelayMs, reducedMotion, value])

  // Cancel running animations cleanly if reducedMotion switches on
  useEffect(() => {
    if (reducedMotion) {
      if (revealTimerRef.current) {
        clearTimeout(revealTimerRef.current)
        revealTimerRef.current = null
      }
      if (pendingDelayTimerRef.current) {
        clearTimeout(pendingDelayTimerRef.current)
        pendingDelayTimerRef.current = null
      }
      for (const a of animsRef.current) a.cancel()
      animsRef.current = []
    }
  }, [reducedMotion])

  useEffect(() => {
    return () => {
      if (revealTimerRef.current) clearTimeout(revealTimerRef.current)
      if (pendingDelayTimerRef.current) clearTimeout(pendingDelayTimerRef.current)
      for (const a of animsRef.current) a.cancel()
      animsRef.current = []
    }
  }, [])

  // Launch WAAPI reel animations whenever activeRoll starts a new runId
  useLayoutEffect(() => {
    if (!activeRoll) return undefined
    const { runId, slots, metrics, midFlightStarts } = activeRoll
    const rowH = metrics.rowHeight
    const strideH = Math.ceil(rowH * 1.32)
    const centerOffset = (rowH - strideH) / 2
    const toTranslateY = (index: number) => (-index * strideH + centerOffset).toFixed(2)
    const anims: Animation[] = []
    let widthFinishTimer: ReturnType<typeof setTimeout> | null = null

    for (const slot of slots) {
      if (slot.kind !== 'digit') continue
      const reelEl = reelRefs.current.get(slot.key)
      if (!reelEl || typeof reelEl.animate !== 'function') continue

      const targetIndex = 10 + slot.digit
      const midStart = midFlightStarts.get(slot.key)
      let startIndex: number

      if (midStart !== undefined) {
        startIndex = Math.max(0, Math.min(29, midStart))
      } else if (slot.shouldRoll) {
        startIndex = Math.max(0, Math.min(29, targetIndex - slot.rollSteps))
      } else {
        startIndex = slot.prevDigit !== null ? 10 + slot.prevDigit : targetIndex
      }

      const travel = targetIndex - startIndex
      if (Math.abs(travel) < 0.01) {
        reelEl.style.transform = `translate3d(0, ${toTranslateY(targetIndex)}px, 0)`
        continue
      }

      const overshootIndex = Math.max(
        0,
        Math.min(29, targetIndex + Math.sign(travel) * ROLLING_NUMBER_CONFIG.overshootDigits)
      )

      reelEl.style.willChange = 'transform'
      const anim = reelEl.animate(
        [
          {
            transform: `translate3d(0, ${toTranslateY(startIndex)}px, 0)`,
            offset: 0,
            easing: 'cubic-bezier(0.25, 0.92, 0.45, 1)',
          },
          {
            transform: `translate3d(0, ${toTranslateY(overshootIndex)}px, 0)`,
            offset: 0.54,
            easing: 'cubic-bezier(0.32, 0, 0.4, 1)',
          },
          {
            transform: `translate3d(0, ${toTranslateY(targetIndex)}px, 0)`,
            offset: 1,
          },
        ],
        {
          duration: ROLLING_NUMBER_CONFIG.digitRollDurationMs,
          delay: slot.rollOrderFromRight * ROLLING_NUMBER_CONFIG.digitStaggerMs,
          fill: 'both',
        }
      )
      anims.push(anim)
    }

    animsRef.current = anims

    const rafWidthId = requestAnimationFrame(() => {
      if (runIdRef.current !== runId) return
      setActiveRoll((prev) =>
        prev && prev.runId === runId ? { ...prev, enteredReady: true } : prev
      )
    })

    let cancelled = false
    const settleAfterFinish = () => {
      if (cancelled || runIdRef.current !== runId) return
      for (const a of anims) {
        a.cancel()
      }
      for (const reelEl of reelRefs.current.values()) {
        reelEl.style.willChange = 'auto'
      }
      animsRef.current = []
      setActiveRoll(null)
      onRollCompleteRef.current?.()
    }

    if (anims.length > 0) {
      Promise.all(anims.map((a) => a.finished))
        .then(() => {
          widthFinishTimer = setTimeout(settleAfterFinish, 20)
        })
        .catch(() => {
          // cancelled on rapid toggle or unmount
        })
    } else {
      widthFinishTimer = setTimeout(settleAfterFinish, ROLLING_NUMBER_CONFIG.widthTransitionMs + 30)
    }

    return () => {
      cancelled = true
      cancelAnimationFrame(rafWidthId)
      if (widthFinishTimer) clearTimeout(widthFinishTimer)
      for (const a of anims) {
        a.cancel()
      }
    }
    // Only re-run when a new roll runId starts (enteredReady uses CSS transitions cleanly)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeRoll?.runId])

  const setReelNode = (key: string) => (el: HTMLSpanElement | null) => {
    if (el) {
      reelRefs.current.set(key, el)
    } else {
      reelRefs.current.delete(key)
    }
  }

  const isNonNumeric = !hasNumericDigits(value)

  return (
    <>
      <span className="sr-only" aria-live={announceLive === 'polite' ? 'polite' : undefined}>
        {value}
      </span>

      {effectiveRoll ? (
        <span
          ref={hostRef}
          className={className ? `${className} rolling-number-visual` : 'rolling-number-visual'}
          aria-hidden="true"
          style={{
            ...style,
            position: 'relative',
            display: 'inline-flex',
            alignItems: 'baseline',
            verticalAlign: 'top',
            height: `${effectiveRoll.metrics.rowHeight.toFixed(2)}px`,
            lineHeight: `${effectiveRoll.metrics.rowHeight.toFixed(2)}px`,
          }}
        >
          <span
            style={{
              display: 'block',
              width: 0,
              overflow: 'visible',
              height: `${effectiveRoll.metrics.rowHeight.toFixed(2)}px`,
              lineHeight: `${effectiveRoll.metrics.rowHeight.toFixed(2)}px`,
            }}
          >
            {'\u200B'}
          </span>
          {effectiveRoll.slots.map((slot) => {
            if (slot.kind === 'static') {
              return (
                <span
                  key={slot.key}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    alignSelf: 'center',
                    height: `${effectiveRoll.metrics.rowHeight.toFixed(2)}px`,
                    lineHeight: `${effectiveRoll.metrics.rowHeight.toFixed(2)}px`,
                  }}
                >
                  {slot.value}
                </span>
              )
            }

            if (slot.kind === 'exiting-digit') {
              const prevW = effectiveRoll.metrics.digits[slot.digit] ?? 0
              return (
                <span
                  key={slot.key}
                  className="rolling-number-slot"
                  style={{
                    alignSelf: 'center',
                    width: effectiveRoll.enteredReady ? '0px' : `${prevW.toFixed(2)}px`,
                    opacity: effectiveRoll.enteredReady ? 0 : 1,
                    height: `${effectiveRoll.metrics.rowHeight.toFixed(2)}px`,
                    transition: `width ${ROLLING_NUMBER_CONFIG.widthTransitionMs}ms cubic-bezier(0.22, 1, 0.36, 1), opacity ${ROLLING_NUMBER_CONFIG.widthTransitionMs * 0.75}ms ease`,
                  }}
                >
                  <span
                    className="rolling-number-digit-item"
                    style={{
                      height: `${effectiveRoll.metrics.rowHeight.toFixed(2)}px`,
                      lineHeight: `${effectiveRoll.metrics.rowHeight.toFixed(2)}px`,
                    }}
                  >
                    {slot.digit}
                  </span>
                </span>
              )
            }

            const targetW = effectiveRoll.metrics.digits[slot.digit] ?? 0
            const prevW =
              slot.prevDigit !== null
                ? (effectiveRoll.metrics.digits[slot.prevDigit] ?? targetW)
                : 0
            const needsWidthTransition = slot.isEntering || Math.abs(targetW - prevW) >= 0.5
            const slotWidth = slot.isEntering
              ? effectiveRoll.enteredReady
                ? targetW
                : 0
              : !needsWidthTransition || effectiveRoll.enteredReady
                ? targetW
                : prevW
            const strideH = Math.ceil(effectiveRoll.metrics.rowHeight * 1.32)

            return (
              <span
                key={slot.key}
                className="rolling-number-slot"
                style={{
                  alignSelf: 'center',
                  width: `${slotWidth.toFixed(2)}px`,
                  opacity: slot.isEntering && !effectiveRoll.enteredReady ? 0 : 1,
                  height: `${effectiveRoll.metrics.rowHeight.toFixed(2)}px`,
                  transition: needsWidthTransition
                    ? `width ${ROLLING_NUMBER_CONFIG.widthTransitionMs}ms cubic-bezier(0.22, 1, 0.36, 1), opacity ${ROLLING_NUMBER_CONFIG.widthTransitionMs * 0.75}ms ease`
                    : undefined,
                }}
              >
                <span ref={setReelNode(slot.key)} className="rolling-number-strip">
                  {DIGIT_REEL_VALUES.map((numeral, idx) => (
                    <span
                      key={idx}
                      className="rolling-number-digit-item"
                      style={{
                        height: `${strideH}px`,
                        lineHeight: `${strideH}px`,
                      }}
                    >
                      {numeral}
                    </span>
                  ))}
                </span>
              </span>
            )
          })}
        </span>
      ) : isNonNumeric && !staticNonNumeric ? (
        <span ref={hostRef} style={{ display: 'inline' }}>
          <RollingTextLine
            text={value}
            direction={direction}
            className={className}
            style={style}
            reducedMotion={reducedMotion}
            ariaHidden
          />
        </span>
      ) : (
        <span ref={hostRef} className={className} aria-hidden="true" style={style}>
          {value}
        </span>
      )}
    </>
  )
})

export default RollingNumber
