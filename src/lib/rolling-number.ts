/**
 * Motion timings tuned from 30 fps frame inspection of reference/pricing-reference.mp4:
 * - Toggle thumb slides across options in ~300-333 ms.
 * - Rolling digit reels travel 5-13 numerals in ~733-767 ms (~720 ms + stagger) with subtle overshoot
 *   peaking near offset 0.54 (~375-400 ms) and settling smoothly onto the target numeral.
 * - Caption and period roll vertically + fade in ~433-467 ms (~440 ms).
 * - CTA button fill + arrow swap completes in ~267-300 ms (~280 ms).
 */
export const ROLLING_NUMBER_CONFIG = {
  digitRollDurationMs: 720,
  digitStaggerMs: 50,
  revealCardStaggerMs: 100,
  heroStatRevealStaggerMs: 150,
  heroStatIntersectionThreshold: 0.5,
  revealIntersectionThreshold: 0.4,
  toggleThumbDurationMs: 320,
  captionRollDurationMs: 440,
  buttonHoverDurationMs: 280,
  widthTransitionMs: 320,
  overshootDigits: 0.65,
} as const

export const DIGIT_REEL_VALUES = [
  0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 0, 1, 2, 3, 4, 5, 6, 7, 8, 9,
] as const

export interface NumberDigitSlot {
  kind: 'digit'
  key: string
  placeFromRight: number
  digit: number
  prevDigit: number | null
  rollSteps: number
  shouldRoll: boolean
  rollOrderFromRight: number
  isEntering: boolean
}

export interface NumberStaticSlot {
  kind: 'static'
  key: string
  value: string
}

export interface NumberExitingDigitSlot {
  kind: 'exiting-digit'
  key: string
  placeFromRight: number
  digit: number
}

export type NumberSlot = NumberDigitSlot | NumberStaticSlot | NumberExitingDigitSlot

const DIGIT_RE = /^[0-9]$/

/**
 * Splits a string into user-perceived graphemes using Intl.Segmenter when available.
 */
export function splitNumberGraphemes(text: string): string[] {
  if (text.length === 0) return []
  if (typeof Intl !== 'undefined' && typeof Intl.Segmenter === 'function') {
    const segmenter = new Intl.Segmenter(undefined, { granularity: 'grapheme' })
    const out: string[] = []
    for (const part of segmenter.segment(text)) {
      out.push(part.segment)
    }
    return out
  }
  return Array.from(text)
}

/**
 * Returns true if the text contains at least one numeric digit (0-9).
 * Values with no digits (e.g. "Custom", "Fast") stay static.
 */
export function hasNumericDigits(text: string): boolean {
  return /[0-9]/.test(text)
}

function extractDigitsFromRight(text: string): number[] {
  const segs = splitNumberGraphemes(text)
  const digits: number[] = []
  for (let i = segs.length - 1; i >= 0; i -= 1) {
    const ch = segs[i] ?? ''
    if (DIGIT_RE.test(ch)) {
      digits.push(Number(ch))
    }
  }
  return digits
}

/**
 * Computes signed reel travel in digit steps from `fromDigit` to `toDigit` within our
 * 3-cycle (0..29) reel centered at cycle 1 (indices 10..19).
 * When the two digits differ by fewer than 4 steps, adds a full 10-digit cycle so
 * passing numerals are clearly visible while preserving natural roll direction.
 */
export function computeReelDelta(fromDigit: number, toDigit: number): number {
  const diff = toDigit - fromDigit
  if (diff === 0) return 0
  if (Math.abs(diff) >= 4) {
    return diff
  }
  return diff > 0 ? diff + 10 : diff - 10
}

/**
 * Splits any numeric text (with optional prefixes, infixes, or suffixes such as "$1,499",
 * "50+", "24/7", "1.5k", or "100%") into right-aligned digit reels and static character slots.
 */
export function alignNumberSlots(
  prevText: string | null,
  nextText: string,
  mode: 'toggle' | 'reveal' = 'toggle'
): NumberSlot[] {
  const nextSegments = splitNumberGraphemes(nextText)
  const nextDigitsFromRight = extractDigitsFromRight(nextText)
  const totalNextDigits = nextDigitsFromRight.length

  if (mode === 'reveal') {
    let digitCursorFromRight = totalNextDigits - 1
    let rollOrder = 0
    const slots: NumberSlot[] = []
    const rollingSlots: NumberDigitSlot[] = []

    for (let i = 0; i < nextSegments.length; i += 1) {
      const ch = nextSegments[i] ?? ''
      if (DIGIT_RE.test(ch)) {
        const placeFromRight = digitCursorFromRight
        digitCursorFromRight -= 1
        const targetDigit = Number(ch)
        const steps = targetDigit === 0 ? 10 : computeReelDelta(0, targetDigit)
        const digitSlot: NumberDigitSlot = {
          kind: 'digit',
          key: `digit-${placeFromRight}`,
          placeFromRight,
          digit: targetDigit,
          prevDigit: 0,
          rollSteps: steps,
          shouldRoll: true,
          rollOrderFromRight: 0,
          isEntering: false,
        }
        slots.push(digitSlot)
        rollingSlots.push(digitSlot)
      } else {
        slots.push({
          kind: 'static',
          key: `static-before-${Math.max(0, digitCursorFromRight)}-${i}`,
          value: ch,
        })
      }
    }

    for (let r = rollingSlots.length - 1; r >= 0; r -= 1) {
      const slot = rollingSlots[r]
      if (slot) {
        slot.rollOrderFromRight = rollOrder
        rollOrder += 1
      }
    }
    return slots
  }

  const prevDigitsFromRight = prevText !== null ? extractDigitsFromRight(prevText) : []
  const totalPrevDigits = prevDigitsFromRight.length

  const slots: NumberSlot[] = []
  const changingSlots: NumberDigitSlot[] = []
  let digitCursorFromRight = totalNextDigits - 1

  for (let i = 0; i < nextSegments.length; i += 1) {
    const ch = nextSegments[i] ?? ''
    if (DIGIT_RE.test(ch)) {
      const placeFromRight = digitCursorFromRight
      digitCursorFromRight -= 1
      const digit = Number(ch)
      const prevDigit =
        prevText === null
          ? digit
          : placeFromRight < prevDigitsFromRight.length
            ? (prevDigitsFromRight[placeFromRight] ?? null)
            : null
      const isEntering = prevText !== null && prevDigit === null
      const shouldRoll = prevText !== null && prevDigit !== null && prevDigit !== digit
      const rollSteps = shouldRoll && prevDigit !== null ? computeReelDelta(prevDigit, digit) : 0

      const digitSlot: NumberDigitSlot = {
        kind: 'digit',
        key: `digit-${placeFromRight}`,
        placeFromRight,
        digit,
        prevDigit,
        rollSteps,
        shouldRoll,
        rollOrderFromRight: 0,
        isEntering,
      }
      slots.push(digitSlot)
      if (shouldRoll) {
        changingSlots.push(digitSlot)
      }
    } else {
      slots.push({
        kind: 'static',
        key: `static-before-${Math.max(0, digitCursorFromRight)}-${i}`,
        value: ch,
      })
    }
  }

  // Assign stagger order right-to-left (ones place = 0)
  let order = 0
  for (let r = changingSlots.length - 1; r >= 0; r -= 1) {
    const slot = changingSlots[r]
    if (slot) {
      slot.rollOrderFromRight = order
      order += 1
    }
  }

  // If digit count shrank, append exiting digit metadata in place before the highest remaining digit
  if (prevText !== null && totalPrevDigits > totalNextDigits) {
    const firstDigitIdx = slots.findIndex((s) => s.kind === 'digit')
    const insertAt = firstDigitIdx >= 0 ? firstDigitIdx : slots.length
    const exiting: NumberExitingDigitSlot[] = []
    for (let place = totalPrevDigits - 1; place >= totalNextDigits; place -= 1) {
      const d = prevDigitsFromRight[place] ?? 0
      exiting.push({
        kind: 'exiting-digit',
        key: `digit-${place}`,
        placeFromRight: place,
        digit: d,
      })
    }
    slots.splice(insertAt, 0, ...exiting)
  }

  return slots
}

/**
 * Returns the maximum numeric reel duration (including stagger) for an aligned slot list.
 */
export function getNumberRollTotalDurationMs(slots: readonly NumberSlot[]): number {
  let maxEnd = 0
  for (const slot of slots) {
    if (slot.kind === 'digit' && (slot.shouldRoll || slot.isEntering)) {
      const end =
        slot.rollOrderFromRight * ROLLING_NUMBER_CONFIG.digitStaggerMs +
        ROLLING_NUMBER_CONFIG.digitRollDurationMs
      if (end > maxEnd) maxEnd = end
    } else if (slot.kind === 'exiting-digit') {
      if (ROLLING_NUMBER_CONFIG.widthTransitionMs > maxEnd) {
        maxEnd = ROLLING_NUMBER_CONFIG.widthTransitionMs
      }
    }
  }
  return maxEnd
}
