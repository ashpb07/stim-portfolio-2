import FadeIn from '@/components/public/FadeIn'
import { SERVICES } from '@/data/services'

export default function Services() {
  return (
    <section
      id="services"
      style={{
        background: 'var(--off-white)',
        borderRadius: 'var(--r-section) var(--r-section) 0 0',
        padding: 'clamp(60px,8vw,120px) clamp(20px,5vw,52px)',
      }}
    >
      <div style={{ maxWidth: 1000, margin: '0 auto' }}>
        <FadeIn>
          <span className="label label-light" style={{ display: 'inline-block', marginBottom: 16 }}>
            What We Do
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
            Services
          </h2>
        </FadeIn>

        {SERVICES.map(({ num, name, desc }, i) => (
          <FadeIn key={num} delay={i * 0.07}>
            <div
              className="service-row"
              style={{
                display: 'flex',
                alignItems: 'flex-start',
                gap: 'clamp(16px,3vw,52px)',
                padding: 'clamp(24px,3vw,40px) 0',
              }}
            >
              <span
                style={{
                  fontFamily: "var(--font-kanit), 'Kanit', sans-serif",
                  fontSize: 'clamp(2.4rem,6.5vw,96px)',
                  fontWeight: 900,
                  color: 'rgba(0,0,0,0.1)',
                  lineHeight: 1,
                  flexShrink: 0,
                  letterSpacing: '-0.04em',
                  userSelect: 'none',
                }}
              >
                {num}
              </span>
              <div style={{ paddingTop: 'clamp(4px,0.8vw,10px)', flex: 1 }}>
                <div
                  style={{
                    fontFamily: "var(--font-kanit), 'Kanit', sans-serif",
                    fontWeight: 600,
                    textTransform: 'uppercase',
                    fontSize: 'clamp(1rem,1.9vw,1.75rem)',
                    color: 'var(--black)',
                    marginBottom: 8,
                    letterSpacing: '-0.01em',
                  }}
                >
                  {name}
                </div>
                <div
                  style={{
                    fontWeight: 300,
                    fontSize: 'clamp(0.85rem,1.25vw,1.05rem)',
                    color: 'rgba(0,0,0,0.52)',
                    lineHeight: 1.65,
                    maxWidth: 580,
                  }}
                >
                  {desc}
                </div>
              </div>
              <div
                style={{ flexShrink: 0, paddingTop: 'clamp(4px,0.8vw,10px)', opacity: 0.2 }}
                aria-hidden="true"
              >
                <svg
                  width="20"
                  height="20"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="black"
                  strokeWidth="1.5"
                >
                  <path d="M7 17L17 7M17 7H7M17 7V17" />
                </svg>
              </div>
            </div>
          </FadeIn>
        ))}
      </div>
    </section>
  )
}
