import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import {
  PRICING_MOTION_CONFIG,
  alignPriceSlots,
  computeReelDelta,
  computeSavingPercentage,
  getPriceRollTotalDurationMs,
  isNumericPriceText,
  parsePriceAmount,
  shouldShowPricingToggle,
} from '@/lib/pricing/rolling'
import { pricingPlanInputSchema, siteSettingsInputSchema } from '@/lib/validation/cms'
import PricingToggle from '@/components/public/PricingToggle'
import PricingButton from '@/components/public/PricingButton'
import Pricing from '@/sections/Pricing'
import type { PublicPricingPlan } from '@/lib/services/public-content'

function makePlan(overrides: Partial<PublicPricingPlan> = {}): PublicPricingPlan {
  return {
    id: 'p1',
    slug: 'starter',
    name: 'Starter',
    price: '$1,499',
    billingPeriod: '/ project',
    captionText: null,
    priceAmount: null,
    altPriceText: null,
    altPeriodText: null,
    altCaptionText: null,
    altPriceAmount: null,
    description: 'Clean digital build.',
    featured: false,
    ctaLabel: 'Get Started',
    features: ['Fast delivery'],
    ...overrides,
  }
}

describe('pricing rolling pure logic', () => {
  it('aligns digits from the right and detects changing vs static slots ($15 -> $10)', () => {
    const slots = alignPriceSlots('$15', '$10', 'toggle')
    const digits = slots.filter((s) => s.kind === 'digit')
    expect(digits).toHaveLength(2)

    // Leftmost digit '1' stays unchanged
    expect(digits[0]).toMatchObject({
      placeFromRight: 1,
      digit: 1,
      prevDigit: 1,
      shouldRoll: false,
    })

    // Ones digit '5' -> '0' rolls down cleanly
    expect(digits[1]).toMatchObject({
      placeFromRight: 0,
      digit: 0,
      prevDigit: 5,
      shouldRoll: true,
      rollOrderFromRight: 0,
      rollSteps: -5,
    })
  })

  it('handles different digit counts cleanly ($1,499 <-> $12,999)', () => {
    const expandSlots = alignPriceSlots('$1,499', '$12,999', 'toggle')
    const expandDigits = expandSlots.filter((s) => s.kind === 'digit')
    expect(
      expandDigits.map((d) => [d.placeFromRight, d.digit, d.shouldRoll, d.isEntering])
    ).toEqual([
      [4, 1, false, true],
      [3, 2, true, false],
      [2, 9, true, false],
      [1, 9, false, false],
      [0, 9, false, false],
    ])
    // Right-to-left stagger: hundreds place (4->9) = 0, thousands (1->2) = 1
    expect(expandDigits[2]?.rollOrderFromRight).toBe(0)
    expect(expandDigits[1]?.rollOrderFromRight).toBe(1)

    const shrinkSlots = alignPriceSlots('$12,999', '$1,499', 'toggle')
    const exiting = shrinkSlots.filter((s) => s.kind === 'exiting-digit')
    expect(exiting).toHaveLength(1)
    expect(exiting[0]).toMatchObject({ placeFromRight: 4, digit: 1 })
    expect(getPriceRollTotalDurationMs(expandSlots)).toBe(
      PRICING_MOTION_CONFIG.digitRollDurationMs + PRICING_MOTION_CONFIG.digitStaggerMs
    )
  })

  it('adds cycle travel when digits differ by less than 4 steps', () => {
    expect(computeReelDelta(0, 5)).toBe(5)
    expect(computeReelDelta(5, 0)).toBe(-5)
    expect(computeReelDelta(1, 2)).toBe(11)
    expect(computeReelDelta(2, 1)).toBe(-11)
    expect(computeReelDelta(4, 4)).toBe(0)
  })

  it('identifies numeric vs non-numeric price strings cleanly', () => {
    expect(isNumericPriceText('$1,499')).toBe(true)
    expect(isNumericPriceText('$15')).toBe(true)
    expect(isNumericPriceText('Custom')).toBe(false)
    expect(isNumericPriceText('Contact us')).toBe(false)

    expect(parsePriceAmount('$1,499')).toBe(1499)
    expect(parsePriceAmount('$15')).toBe(15)
    expect(parsePriceAmount('Custom')).toBeNull()
    expect(parsePriceAmount('$10k')).toBeNull()
  })

  it('computes saving percentage accurately and returns null when uncomputable', () => {
    expect(
      computeSavingPercentage([makePlan({ price: '$15', altPriceText: '$10', featured: true })])
    ).toBe(33)

    expect(
      computeSavingPercentage([
        makePlan({
          price: 'Custom Tier',
          priceAmount: 200,
          altPriceText: 'Custom Annual',
          altPriceAmount: 150,
        }),
      ])
    ).toBe(25)

    // Cannot compute when non-numeric, zero, or alternate >= primary
    expect(
      computeSavingPercentage([
        makePlan({ price: 'Custom', altPriceText: 'Contact' }),
        makePlan({ price: '$0', altPriceText: '$0' }),
        makePlan({ price: '$100', altPriceText: '$120' }),
      ])
    ).toBeNull()
  })

  it('only enables toggle when both labels and at least one alternate price exist', () => {
    const planWithAlt = makePlan({ altPriceText: '$1,199' })
    const planWithoutAlt = makePlan({ altPriceText: null })

    expect(
      shouldShowPricingToggle({ primaryLabel: 'Monthly', altLabel: 'Yearly' }, [planWithAlt])
    ).toBe(true)
    expect(shouldShowPricingToggle({ primaryLabel: 'Monthly', altLabel: '' }, [planWithAlt])).toBe(
      false
    )
    expect(shouldShowPricingToggle({ primaryLabel: null, altLabel: 'Yearly' }, [planWithAlt])).toBe(
      false
    )
    expect(
      shouldShowPricingToggle({ primaryLabel: 'Monthly', altLabel: 'Yearly' }, [planWithoutAlt])
    ).toBe(false)
  })
})

describe('pricing Zod validation and UI components', () => {
  it('validates and sanitizes new pricing & settings fields without HTML', () => {
    const validPlan = pricingPlanInputSchema.safeParse({
      slug: 'pro-plan',
      name: 'Pro Plan',
      price: '$15',
      billingPeriod: '/ month',
      captionText: 'Billed monthly',
      priceAmount: 15,
      altPriceText: '$10',
      altPeriodText: '/ month',
      altCaptionText: '$120 billed yearly',
      altPriceAmount: 10,
      description: 'Remove all project limits.',
      featured: true,
      ctaLabel: 'Go Pro',
      status: 'published',
      features: ['Unlimited exports'],
    })
    expect(validPlan.success).toBe(true)

    const emptyAltPlan = pricingPlanInputSchema.safeParse({
      slug: 'pro-plan',
      name: 'Pro Plan',
      price: '$15',
      billingPeriod: '/ month',
      captionText: '   ',
      priceAmount: '',
      altPriceText: '',
      description: 'Remove all project limits.',
      featured: false,
      ctaLabel: 'Get Started',
      status: 'draft',
      features: [],
    })
    expect(emptyAltPlan.success).toBe(true)
    if (emptyAltPlan.success) {
      expect(emptyAltPlan.data.altPriceText).toBeNull()
      expect(emptyAltPlan.data.priceAmount).toBeNull()
      expect(emptyAltPlan.data.captionText).toBeNull()
    }

    const htmlRejected = pricingPlanInputSchema.safeParse({
      slug: 'pro-plan',
      name: 'Pro Plan',
      price: '$15',
      billingPeriod: '/ month',
      altPriceText: '<b>$10</b>',
      description: 'Remove all limits.',
      featured: false,
      ctaLabel: 'Go',
      status: 'draft',
      features: [],
    })
    expect(htmlRejected.success).toBe(false)

    const settingsHtml = siteSettingsInputSchema.safeParse({
      companyName: 'Stim Solutions',
      tagline: 'Build. Scale. Grow.',
      heroEyebrow: 'Tech · Creative · Agency',
      heroHeadline: 'Where Tech Meets Creativity',
      heroSubheadline: 'Exceptional digital experiences built to last.',
      processTitle: 'Process',
      processSubtitle: '',
      productsTitle: 'Products',
      productsSubtitle: '',
      productsCtaLabel: 'Start',
      productsCtaHref: '#contact',
      pricingOptionPrimaryLabel: '<script>Monthly</script>',
      pricingOptionAltLabel: 'Yearly',
      aboutEyebrow: 'About',
      aboutTitle: 'About Us',
      aboutText: 'Long enough agency bio copy here.',
      contactEmail: 'hello@stim.example',
      contactWebsite: 'stim.example',
      contactHours: 'Mon-Fri',
      footerTagline: 'Crafted by Stim Solutions.',
      socialLinks: {},
      footerLinks: [],
      marqueeMedia: [],
      decorativeImages: {},
      seoTitle: 'Stim Solutions',
      seoDescription: 'Agency site description.',
      ogImageMediaId: null,
    })
    expect(settingsHtml.success).toBe(false)
  })

  it('supports keyboard navigation, accessible live prices, and static fallback plans without alt prices', () => {
    const onChange = vi.fn()
    render(
      <PricingToggle
        primaryLabel="Monthly"
        altLabel="Yearly"
        selected="primary"
        discountPct={33}
        onChange={onChange}
      />
    )
    const group = screen.getByRole('radiogroup', { name: /billing options/i })
    expect(group).toBeInTheDocument()
    const monthlyBtn = screen.getByRole('radio', { name: /monthly/i })
    const yearlyBtn = screen.getByRole('radio', { name: /yearly/i })
    expect(monthlyBtn).toHaveAttribute('aria-checked', 'true')
    expect(yearlyBtn).toHaveTextContent('-33%')

    fireEvent.keyDown(monthlyBtn, { key: 'ArrowRight' })
    expect(onChange).toHaveBeenCalledWith('alt')

    render(<PricingButton href="#contact" label="Get Started" featured={false} />)
    expect(screen.getByRole('link', { name: /get started/i })).toHaveAttribute('href', '#contact')
  })

  it('keeps plans without alt prices static across toggle states and hides toggle when labels are missing', () => {
    const plans = [
      makePlan({
        id: 'p1',
        slug: 'pro',
        name: 'Pro',
        price: '$15',
        billingPeriod: '/ month',
        captionText: 'Billed monthly',
        altPriceText: '$10',
        altPeriodText: '/ month',
        altCaptionText: '$120 billed yearly',
      }),
      makePlan({
        id: 'p2',
        slug: 'enterprise',
        name: 'Enterprise',
        price: 'Custom',
        billingPeriod: '/ quote',
        altPriceText: null,
      }),
    ]

    const { rerender } = render(
      <Pricing plans={plans} primaryOptionLabel="Monthly" altOptionLabel="Yearly" />
    )
    expect(screen.getByRole('radiogroup')).toBeInTheDocument()

    const yearlyRadio = screen.getByRole('radio', { name: /yearly/i })
    fireEvent.click(yearlyRadio)
    expect(yearlyRadio).toHaveAttribute('aria-checked', 'true')

    // Pro switched in sr-only live text while Enterprise kept "Custom"
    const srLiveTexts = Array.from(document.querySelectorAll('.sr-only[aria-live="polite"]')).map(
      (n) => n.textContent
    )
    expect(srLiveTexts).toContain('$10')
    expect(srLiveTexts).toContain('Custom')
    expect(screen.getByText('$120 billed yearly')).toBeInTheDocument()

    // Missing option label hides the toggle cleanly
    rerender(<Pricing plans={plans} primaryOptionLabel={null} altOptionLabel="Yearly" />)
    expect(screen.queryByRole('radiogroup')).toBeNull()
  })
})
