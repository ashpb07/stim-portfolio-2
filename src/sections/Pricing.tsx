import FadeIn from '@/components/public/FadeIn'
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

interface PricingProps {
  plans: PublicPricingPlan[]
}

export default function Pricing({ plans }: PricingProps) {
  if (plans.length === 0) {
    return null
  }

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
              marginBottom: 'clamp(40px,6vw,88px)',
            }}
          >
            Pricing
          </h2>
        </FadeIn>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit,minmax(280px,1fr))',
            gap: 20,
            alignItems: 'start',
          }}
        >
          {plans.map(
            ({ id, name, price, billingPeriod, description, features, featured, ctaLabel }, i) => (
              <FadeIn key={id} delay={i * 0.1}>
                <div
                  className={`price-card${featured ? ' featured' : ''}`}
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
                    style={{ display: 'flex', alignItems: 'baseline', gap: 6, marginBottom: 10 }}
                  >
                    <span
                      className="display"
                      style={{
                        fontSize: 'clamp(2rem,3.5vw,2.8rem)',
                        color: featured ? 'white' : 'var(--black)',
                      }}
                    >
                      {price}
                    </span>
                    <span
                      style={{
                        fontSize: 13,
                        color: featured ? 'rgba(255,255,255,0.52)' : 'rgba(0,0,0,0.52)',
                      }}
                    >
                      {billingPeriod}
                    </span>
                  </div>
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

                  {featured ? (
                    <a
                      href="#contact"
                      className="btn-primary"
                      style={{ display: 'block', textAlign: 'center', padding: 13 }}
                    >
                      {ctaLabel || 'Get Started'}
                    </a>
                  ) : (
                    <a
                      href="#contact"
                      className="btn-ghost-light"
                      style={{ display: 'block', textAlign: 'center', padding: 13 }}
                    >
                      {ctaLabel || 'Get Started'}
                    </a>
                  )}
                </div>
              </FadeIn>
            )
          )}
        </div>
      </div>
    </section>
  )
}
