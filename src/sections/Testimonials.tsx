import FadeIn from '@/components/public/FadeIn'
import MediaRenderer from '@/components/public/MediaRenderer'
import type { PublicTestimonial } from '@/lib/services/public-content'

interface TestimonialsProps {
  items: PublicTestimonial[]
}

export default function Testimonials({ items }: TestimonialsProps) {
  if (items.length === 0) {
    return null
  }

  return (
    <section
      id="testimonials"
      data-nav-theme="dark"
      style={{
        background: 'var(--black)',
        borderTop: '1px solid rgba(255,255,255,0.06)',
        padding: 'clamp(60px,8vw,120px) clamp(20px,5vw,52px)',
      }}
    >
      <div style={{ maxWidth: 1060, margin: '0 auto' }}>
        <FadeIn>
          <span className="label" style={{ display: 'inline-block', marginBottom: 16 }}>
            Client Stories
          </span>
          <h2
            className="display hero-gradient"
            style={{
              fontSize: 'clamp(3.2rem,9vw,108px)',
              textTransform: 'uppercase',
              marginBottom: 'clamp(40px,6vw,72px)',
            }}
          >
            Testimonials
          </h2>
        </FadeIn>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit,minmax(280px,1fr))',
            gap: 20,
          }}
        >
          {items.map((item, i) => (
            <FadeIn key={item.id} delay={i * 0.08}>
              <blockquote
                className="glass-dark"
                style={{
                  borderRadius: 'var(--r-xl)',
                  padding: 'clamp(28px,3vw,40px)',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  gap: 24,
                  height: '100%',
                }}
              >
                <p
                  style={{
                    color: 'rgba(255,255,255,0.82)',
                    fontSize: '1.05rem',
                    fontWeight: 300,
                    lineHeight: 1.7,
                  }}
                >
                  &ldquo;{item.quote}&rdquo;
                </p>
                <footer style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                  {item.avatar && (
                    <MediaRenderer
                      asset={item.avatar}
                      alt={item.authorName}
                      width={80}
                      height={80}
                      style={{
                        width: 40,
                        height: 40,
                        borderRadius: '50%',
                        objectFit: 'cover',
                        flexShrink: 0,
                      }}
                    />
                  )}
                  <div>
                    <div
                      style={{
                        color: 'rgba(255,255,255,0.92)',
                        fontWeight: 600,
                        fontSize: 14,
                      }}
                    >
                      {item.authorName}
                    </div>
                    <div style={{ color: 'rgba(255,255,255,0.52)', fontSize: 12 }}>
                      {item.authorRole}
                      {item.company ? ` · ${item.company}` : ''}
                    </div>
                  </div>
                </footer>
              </blockquote>
            </FadeIn>
          ))}
        </div>
      </div>
    </section>
  )
}
