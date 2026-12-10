'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { useReducedMotion } from 'framer-motion'
import FadeIn from '@/components/public/FadeIn'
import PricingToggle, { type BillingOption } from '@/components/public/PricingToggle'
import PricingButton from '@/components/public/PricingButton'
import RollingNumber, { RollingTextLine } from '@/components/public/RollingNumber'
import { PRICING_MOTION_CONFIG } from '@/lib/pricing/rolling'
import type { PublicPricingPlan } from '@/lib/services/public-content'

function CheckIcon({ color }: { color: string }) {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke={color}
      strokeWidth="2.5"
      aria-hidden="true"
      style={{ flexShrink: 0, marginTop: 2 }}
    >
      <polyline points="20 6 9 17 4 12" />
    </svg>
  )
}

export interface PricingSectionClientProps {
  plans: PublicPricingPlan[]
  primaryOptionLabel: string | null
  altOptionLabel: string | null
  showToggle: boolean
  discountPct: number | null
}

export default function PricingSectionClient({
  plans,
  primaryOptionLabel,
  altOptionLabel,
  showToggle,
  discountPct,
}: PricingSectionClientProps) {
  const prefersReduced = Boolean(useReducedMotion())
  const [selected, setSelected] = useState<BillingOption>('primary')
  const [rollDirection, setRollDirection] = useState<1 | -1>(1)
  const [revealState, setRevealState] = useState<Record<number, number>>({})

  const cardElsRef = useRef(new Map<number, HTMLDivElement>())
  const triggeredCardsRef = useRef(new Set<number>())

  const setCardEl = useCallback(
    (index: number) => (el: HTMLDivElement | null) => {
      if (el) {
        cardElsRef.current.set(index, el)
      } else {
        cardElsRef.current.delete(index)
      }
    },
    []
  )

  const handleToggleChange = useCallback(
    (next: BillingOption) => {
      if (next === selected) return
      setRollDirection(next === 'alt' ? 1 : -1)
      setSelected(next)
    },
    [selected]
  )

  useEffect(() => {
    if (showToggle || prefersReduced || typeof IntersectionObserver !== 'function') {
      return undefined
    }

    const indexByEl = new Map<Element, number>()
    for (const [idx, el] of cardElsRef.current.entries()) {
      indexByEl.set(el, idx)
    }
    if (indexByEl.size === 0) return undefined

    const obs = new IntersectionObserver(
      (entries) => {
        const newlyVisible: number[] = []
        for (const entry of entries) {
          if (
            !entry.isIntersecting ||
            entry.intersectionRatio < PRICING_MOTION_CONFIG.revealIntersectionThreshold
          ) {
            continue
          }
          const idx = indexByEl.get(entry.target)
          if (idx === undefined || triggeredCardsRef.current.has(idx)) {
            continue
          }
          triggeredCardsRef.current.add(idx)
          obs.unobserve(entry.target)
          newlyVisible.push(idx)
        }

        if (newlyVisible.length > 0) {
          newlyVisible.sort((a, b) => a - b)
          setRevealState((prev) => {
            const next = { ...prev }
            for (let order = 0; order < newlyVisible.length; order += 1) {
              const cardIdx = newlyVisible[order]
              if (cardIdx !== undefined) {
                next[cardIdx] = order * PRICING_MOTION_CONFIG.revealCardStaggerMs
              }
            }
            return next
          })
        }
      },
      { threshold: PRICING_MOTION_CONFIG.revealIntersectionThreshold }
    )

    for (const [idx, el] of cardElsRef.current.entries()) {
      if (!triggeredCardsRef.current.has(idx)) {
        obs.observe(el)
      }
    }

    return () => obs.disconnect()
  }, [showToggle, prefersReduced, plans])

  return (
    <>
      {showToggle && primaryOptionLabel && altOptionLabel && (
        <PricingToggle
          primaryLabel={primaryOptionLabel}
          altLabel={altOptionLabel}
          selected={selected}
          discountPct={discountPct}
          onChange={handleToggleChange}
        />
      )}

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit,minmax(280px,1fr))',
          gap: 20,
          alignItems: 'start',
        }}
      >
        {plans.map((plan, i) => {
          const { id, name, description, features, featured, ctaLabel } = plan
          const hasAlt = Boolean(plan.altPriceText?.trim())
          const useAlt = showToggle && selected === 'alt' && hasAlt

          const activePrice = useAlt ? (plan.altPriceText ?? plan.price) : plan.price
          const activePeriod =
            useAlt && plan.altPeriodText ? plan.altPeriodText : plan.billingPeriod
          const hasAnyCaption = Boolean(
            plan.captionText?.trim() || (hasAlt && plan.altCaptionText?.trim())
          )
          const activeCaption = useAlt
            ? (plan.altCaptionText ?? plan.captionText ?? '')
            : (plan.captionText ?? '')

          const revealDelayMs = revealState[i]
          const triggerReveal = !showToggle && revealDelayMs !== undefined

          return (
            <FadeIn key={id} delay={i * 0.1}>
              <div
                ref={setCardEl(i)}
                className={`price-card${featured ? ' featured' : ''}`}
                data-pricing-plan-slug={plan.slug}
                style={{ padding: 'clamp(28px,3vw,44px)', position: 'relative' }}
              >
                {featured && (
                  <div
                    style={{
                      position: 'absolute',
                      top: -14,
                      left: '50%',
                      transform: 'translateX(-50%)',
                      background: 'var(--accent)',
                      padding: '5px 18px',
                      borderRadius: 980,
                      whiteSpace: 'nowrap',
                    }}
                  >
                    <span
                      style={{
                        color: 'white',
                        fontSize: 11,
                        letterSpacing: '0.1em',
                        textTransform: 'uppercase',
                        fontWeight: 600,
                      }}
                    >
                      Most Popular
                    </span>
                  </div>
                )}

                <div
                  style={{
                    fontSize: 11,
                    fontWeight: 600,
                    letterSpacing: '0.12em',
                    textTransform: 'uppercase',
                    color: featured ? 'rgba(255,255,255,0.55)' : 'rgba(0,0,0,0.55)',
                    marginBottom: 10,
                  }}
                >
                  {name}
                </div>

                <div
                  className="pricing-price-row"
                  style={{
                    display: 'flex',
                    alignItems: 'baseline',
                    gap: 6,
                    marginBottom: hasAnyCaption ? 4 : 10,
                    contain: 'layout paint',
                  }}
                >
                  <RollingNumber
                    value={activePrice}
                    direction={rollDirection}
                    reducedMotion={prefersReduced}
                    triggerReveal={triggerReveal}
                    revealDelayMs={revealDelayMs ?? 0}
                    className="display pricing-price-value"
                    style={{
                      fontSize: 'clamp(2rem,3.5vw,2.8rem)',
                      color: featured ? 'white' : 'var(--black)',
                    }}
                  />
                  <span
                    className="pricing-period-label"
                    style={{
                      fontSize: 13,
                      color: featured ? 'rgba(255,255,255,0.52)' : 'rgba(0,0,0,0.52)',
                    }}
                  >
                    <RollingTextLine
                      text={activePeriod}
                      direction={rollDirection}
                      reducedMotion={prefersReduced}
                    />
                  </span>
                </div>

                {hasAnyCaption && (
                  <div
                    className="pricing-caption-row"
                    style={{
                      fontSize: 12,
                      minHeight: '1.45em',
                      lineHeight: 1.45,
                      color: featured ? 'rgba(255,255,255,0.58)' : 'rgba(0,0,0,0.56)',
                      marginBottom: 8,
                      contain: 'layout paint',
                    }}
                  >
                    <RollingTextLine
                      text={activeCaption}
                      direction={rollDirection}
                      reducedMotion={prefersReduced}
                    />
                  </div>
                )}

                <p
                  style={{
                    fontSize: 14,
                    fontWeight: 300,
                    lineHeight: 1.6,
                    color: featured ? 'rgba(255,255,255,0.62)' : 'rgba(0,0,0,0.62)',
                    marginBottom: 28,
                  }}
                >
                  {description}
                </p>

                <ul
                  style={{
                    listStyle: 'none',
                    marginBottom: 32,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 10,
                  }}
                >
                  {features.map((f) => (
                    <li
                      key={f}
                      style={{
                        display: 'flex',
                        gap: 10,
                        alignItems: 'flex-start',
                        fontSize: 14,
                        color: featured ? 'rgba(255,255,255,0.8)' : 'rgba(0,0,0,0.75)',
                      }}
                    >
                      <CheckIcon color={featured ? '#60a5fa' : 'var(--accent)'} />
                      {f}
                    </li>
                  ))}
                </ul>

                <PricingButton
                  href="#contact"
                  label={ctaLabel || 'Get Started'}
                  featured={featured}
                />
              </div>
            </FadeIn>
          )
        })}
      </div>
    </>
  )
}
