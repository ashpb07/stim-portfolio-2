import FadeIn from '@/components/public/FadeIn'
import MediaRenderer from '@/components/public/MediaRenderer'
import type { PublicTeamMember } from '@/lib/services/public-content'

interface TeamProps {
  members: PublicTeamMember[]
}

export default function Team({ members }: TeamProps) {
  if (members.length === 0) {
    return null
  }

  return (
    <section
      id="team"
      data-nav-theme="dark"
      style={{
        background: 'var(--black)',
        borderRadius: 'var(--r-section) var(--r-section) 0 0',
        marginTop: 'clamp(-28px,-3.5vw,-48px)',
        position: 'relative',
        zIndex: 10,
        padding: 'clamp(60px,8vw,120px) clamp(20px,5vw,52px)',
      }}
    >
      <div style={{ maxWidth: 1060, margin: '0 auto' }}>
        <FadeIn>
          <span className="label" style={{ display: 'inline-block', marginBottom: 16 }}>
            The People
          </span>
          <h2
            className="display hero-gradient"
            style={{
              fontSize: 'clamp(3.5rem,10vw,120px)',
              textTransform: 'uppercase',
              marginBottom: 'clamp(40px,6vw,88px)',
            }}
          >
            The Team
          </h2>
        </FadeIn>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit,minmax(220px,1fr))',
            gap: 16,
          }}
        >
          {members.map(({ id, name, role, icon, bio, avatar }, i) => (
            <FadeIn key={id} delay={i * 0.1}>
              <div
                className="team-card glass-dark"
                style={{ padding: 'clamp(28px,3vw,40px)', textAlign: 'center' }}
              >
                {avatar ? (
                  <MediaRenderer
                    asset={avatar}
                    alt={name}
                    width={128}
                    height={128}
                    style={{
                      width: 64,
                      height: 64,
                      borderRadius: '50%',
                      objectFit: 'cover',
                      margin: '0 auto 20px',
                      display: 'block',
                      border: '1px solid rgba(0,113,227,0.35)',
                    }}
                  />
                ) : (
                  <div
                    aria-hidden="true"
                    style={{
                      width: 64,
                      height: 64,
                      borderRadius: '50%',
                      background: 'rgba(0,113,227,0.12)',
                      border: '1px solid rgba(0,113,227,0.2)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      margin: '0 auto 20px',
                      fontSize: '1.6rem',
                    }}
                  >
                    {icon}
                  </div>
                )}
                <div
                  style={{
                    fontFamily: "var(--font-kanit), 'Kanit', sans-serif",
                    fontWeight: 700,
                    fontSize: 'clamp(1rem,1.4vw,1.1rem)',
                    color: 'rgba(255,255,255,0.92)',
                    marginBottom: 4,
                  }}
                >
                  {name}
                </div>
                <div
                  style={{
                    fontSize: 11,
                    fontWeight: 500,
                    letterSpacing: '0.1em',
                    textTransform: 'uppercase',
                    color: 'rgba(255,255,255,0.48)',
                    marginBottom: 14,
                  }}
                >
                  {role}
                </div>
                <div
                  style={{
                    fontSize: 14,
                    fontWeight: 300,
                    lineHeight: 1.6,
                    color: 'rgba(255,255,255,0.56)',
                  }}
                >
                  {bio}
                </div>
              </div>
            </FadeIn>
          ))}
        </div>
      </div>
    </section>
  )
}
