import type { PublicPricingPlan } from '@/lib/services/public-content'
import {
  DIGIT_REEL_VALUES,
  ROLLING_NUMBER_CONFIG,
  alignNumberSlots,
  computeReelDelta,
  getNumberRollTotalDurationMs,
  hasNumericDigits,
  splitNumberGraphemes,
  type NumberDigitSlot,
  type NumberExitingDigitSlot,
  type NumberSlot,
  type NumberStaticSlot,
} from '@/lib/rolling-number'

export {
  DIGIT_REEL_VALUES,
  ROLLING_NUMBER_CONFIG as PRICING_MOTION_CONFIG,
  alignNumberSlots as alignPriceSlots,
  computeReelDelta,
  getNumberRollTotalDurationMs as getPriceRollTotalDurationMs,
  hasNumericDigits as isNumericPriceText,
  splitNumberGraphemes as splitPriceGraphemes,
}

export type PriceDigitSlot = NumberDigitSlot
export type PriceStaticSlot = NumberStaticSlot
export type PriceExitingDigitSlot = NumberExitingDigitSlot
export type PriceSlot = NumberSlot

/**
 * Parses an unambiguous currency/numeric price string (e.g. "$1,499", "$15", "$19.99")
 * into a finite number, returning null for non-numeric or ambiguous values.
 */
export function parsePriceAmount(text: string | null | undefined): number | null {
  if (!text) return null
  const trimmed = text.trim()
  if (!trimmed || !hasNumericDigits(trimmed)) return null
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
