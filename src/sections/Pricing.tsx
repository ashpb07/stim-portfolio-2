import FadeIn from '@/components/public/FadeIn'
import PricingSectionClient from '@/components/public/PricingSectionClient'
import { computeSavingPercentage, shouldShowPricingToggle } from '@/lib/pricing/rolling'
import type { PublicPricingPlan } from '@/lib/services/public-content'

interface PricingProps {
  plans: PublicPricingPlan[]
  primaryOptionLabel?: string | null
  altOptionLabel?: string | null
}

export default function Pricing({
  plans,
  primaryOptionLabel = null,
  altOptionLabel = null,
}: PricingProps) {
  if (plans.length === 0) {
    return null
  }

  const showToggle = shouldShowPricingToggle(
    { primaryLabel: primaryOptionLabel, altLabel: altOptionLabel },
    plans
  )
  const discountPct = showToggle ? computeSavingPercentage(plans) : null

  return (
    <section
      id="pricing"
      data-nav-theme="light"
      style={{
        background: 'var(--off-white)',
        padding: 'clamp(60px,8vw,120px) clamp(20px,5vw,52px)',
      }}
    >
      <div style={{ maxWidth: 1060, margin: '0 auto' }}>
        <FadeIn>
          <span className="label label-light" style={{ display: 'inline-block', marginBottom: 16 }}>
            Transparent Pricing
          </span>
          <h2
            className="display"
            style={{
              color: 'var(--black)',
              fontSize: 'clamp(3.5rem,10vw,120px)',
              textTransform: 'uppercase',
              marginBottom: showToggle ? 'clamp(28px,4vw,44px)' : 'clamp(40px,6vw,88px)',
            }}
          >
            Pricing
          </h2>
        </FadeIn>

        <PricingSectionClient
          plans={plans}
          primaryOptionLabel={primaryOptionLabel}
          altOptionLabel={altOptionLabel}
          showToggle={showToggle}
          discountPct={discountPct}
        />
      </div>
    </section>
  )
}
