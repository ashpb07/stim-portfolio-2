import type { PublicPricingPlan } from '@/lib/services/public-content'

/**
 * Motion timings tuned from 30 fps frame inspection of reference/pricing-reference.mp4:
 * - Toggle thumb slides across options in ~300-333 ms.
 * - Rolling digit reels travel 5-11 numerals in ~733-767 ms (~750 ms) with subtle overshoot
 *   peaking near ~375-400 ms and settling smoothly onto the target numeral.
 * - Caption and period roll vertically + fade in ~433-467 ms (~440 ms).
 * - CTA button fill + arrow swap completes in ~267-300 ms (~280 ms).
 */
export const PRICING_MOTION_CONFIG = {
  digitRollDurationMs: 720,
  digitStaggerMs: 50,
  revealCardStaggerMs: 100,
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

export interface PriceDigitSlot {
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

export interface PriceStaticSlot {
  kind: 'static'
  key: string
  value: string
}

export interface PriceExitingDigitSlot {
  kind: 'exiting-digit'
  key: string
  placeFromRight: number
  digit: number
}

export type PriceSlot = PriceDigitSlot | PriceStaticSlot | PriceExitingDigitSlot

const DIGIT_RE = /^[0-9]$/

/**
 * Splits a string into user-perceived graphemes using Intl.Segmenter when available.
 */
export function splitPriceGraphemes(text: string): string[] {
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
 * Returns true if the price contains at least one numeric digit (0-9).
 * Values such as "Custom" or "Contact us" return false so they animate as vertical text rolls.
 */
export function isNumericPriceText(text: string): boolean {
  return /[0-9]/.test(text)
}

/**
 * Parses an unambiguous currency/numeric price string (e.g. "$1,499", "$15", "$19.99")
 * into a finite number, returning null for non-numeric or ambiguous values.
 */
export function parsePriceAmount(text: string | null | undefined): number | null {
  if (!text) return null
  const trimmed = text.trim()
  if (!trimmed || !isNumericPriceText(trimmed)) return null
  // Reject values with trailing letters/ranges such as "10k", "$1k-$5k", "From 500"
  if (/[a-zA-Z]/.test(trimmed) || /-/.test(trimmed)) return null
  const cleaned = trimmed.replace(/[^0-9.]/g, '')
  if (!cleaned || cleaned === '.') return null
  const dotParts = cleaned.split('.')
  if (dotParts.length > 2) return null
  const num = Number(cleaned)
  return Number.isFinite(num) && num >= 0 ? num : null
}

/**
 * Computes the data-driven saving badge percentage (e.g. 33 for "-33%").
 * Returns null if no published plan has computable positive savings.
 */
export function computeSavingPercentage(
  plans: ReadonlyArray<
    Pick<PublicPricingPlan, 'price' | 'priceAmount' | 'altPriceText' | 'altPriceAmount'> & {
      featured?: boolean
    }
  >
): number | null {
  let featuredSaving: number | null = null
  let maxSaving: number | null = null

  for (const plan of plans) {
    if (!plan.altPriceText?.trim()) continue
    const primary =
      plan.priceAmount !== null && plan.priceAmount !== undefined
        ? plan.priceAmount
        : parsePriceAmount(plan.price)
    const alt =
      plan.altPriceAmount !== null && plan.altPriceAmount !== undefined
        ? plan.altPriceAmount
        : parsePriceAmount(plan.altPriceText)

    if (primary === null || alt === null || primary <= 0 || alt >= primary) {
      continue
    }

    const pct = Math.round(((primary - alt) / primary) * 100)
    if (pct <= 0 || pct >= 100) continue

    if (plan.featured && featuredSaving === null) {
      featuredSaving = pct
    }
    if (maxSaving === null || pct > maxSaving) {
      maxSaving = pct
    }
  }

  return featuredSaving ?? maxSaving
}

/**
 * Determines whether the billing toggle renders: both settings labels must be non-empty
 * and at least one published plan must define an alternate price.
 */
export function shouldShowPricingToggle(
  settings: {
    primaryLabel: string | null | undefined
    altLabel: string | null | undefined
  },
  plans: ReadonlyArray<Pick<PublicPricingPlan, 'altPriceText'>>
): boolean {
  const hasPrimary = Boolean(settings.primaryLabel?.trim())
  const hasAlt = Boolean(settings.altLabel?.trim())
  const hasAnyAltPrice = plans.some((plan) => Boolean(plan.altPriceText?.trim()))
  return hasPrimary && hasAlt && hasAnyAltPrice
}

function extractDigitsFromRight(text: string): number[] {
  const segs = splitPriceGraphemes(text)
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
 * When the two digits differ by less than 4 steps, adds a 10-digit full cycle so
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
 * Aligns `nextText` against `prevText` from the right (ones place first), identifying
 * which digit slots change, their right-to-left stagger order, entering digits,
 * and disappearing digits so digit-count changes animate smoothly with zero jumps.
 */
export function alignPriceSlots(
  prevText: string | null,
  nextText: string,
  mode: 'toggle' | 'reveal' = 'toggle'
): PriceSlot[] {
  const nextSegments = splitPriceGraphemes(nextText)
  const nextDigitsFromRight = extractDigitsFromRight(nextText)
  const totalNextDigits = nextDigitsFromRight.length

  if (mode === 'reveal') {
    let digitCursorFromRight = totalNextDigits - 1
    let rollOrder = 0
    const slots: PriceSlot[] = []
    const rollingSlots: PriceDigitSlot[] = []

    for (let i = 0; i < nextSegments.length; i += 1) {
      const ch = nextSegments[i] ?? ''
      if (DIGIT_RE.test(ch)) {
        const placeFromRight = digitCursorFromRight
        digitCursorFromRight -= 1
        const targetDigit = Number(ch)
        const steps = targetDigit === 0 ? 10 : computeReelDelta(0, targetDigit)
        const digitSlot: PriceDigitSlot = {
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

  const slots: PriceSlot[] = []
  const changingSlots: PriceDigitSlot[] = []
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

      const digitSlot: PriceDigitSlot = {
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
    const exiting: PriceExitingDigitSlot[] = []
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
 * Returns the maximum numeric reel duration (including stagger) for a aligned slot list.
 */
export function getPriceRollTotalDurationMs(slots: readonly PriceSlot[]): number {
  let maxEnd = 0
  for (const slot of slots) {
    if (slot.kind === 'digit' && (slot.shouldRoll || slot.isEntering)) {
      const end =
        slot.rollOrderFromRight * PRICING_MOTION_CONFIG.digitStaggerMs +
        PRICING_MOTION_CONFIG.digitRollDurationMs
      if (end > maxEnd) maxEnd = end
    } else if (slot.kind === 'exiting-digit') {
      if (PRICING_MOTION_CONFIG.widthTransitionMs > maxEnd) {
        maxEnd = PRICING_MOTION_CONFIG.widthTransitionMs
      }
    }
  }
  return maxEnd
}
