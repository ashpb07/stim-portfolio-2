'use client'

import Penguin from './Penguin'

const COLS = [
  {
    t: 'Services',
    ls: [
      { label: 'Web Design', href: '#services' },
      { label: 'UI/UX', href: '#services' },
      { label: 'Mobile Apps', href: '#services' },
      { label: 'Branding', href: '#services' },
      { label: 'AI & Automation', href: '#services' },
    ],
  },
  {
    t: 'Company',
    ls: [
      { label: 'About', href: '#about' },
      { label: 'Projects', href: '#projects' },
      { label: 'Pricing', href: '#pricing' },
      { label: 'Team', href: '#team' },
      { label: 'Contact', href: '#contact' },
    ],
  },
  {
    t: 'Contact',
    ls: [
      { label: 'hello@stimsolutions.com', href: '#contact' },
      { label: 'www.stimsolutions.com', href: '#contact' },
      { label: 'Mon–Fri, 9am–6pm', href: null },
    ],
  },
] as const

const SOCIALS = ['𝕏', 'in', 'Be', 'gh'] as const

export default function Footer() {
  return (
    <footer
      style={{
        background: '#050505',
        borderTop: '1px solid rgba(255,255,255,0.06)',
        padding: 'clamp(48px,6vw,80px) clamp(20px,5vw,52px) clamp(28px,3vw,40px)',
      }}
    >
      <div style={{ maxWidth: 1060, margin: '0 auto' }}>
        <div className="footer-grid">
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 9, marginBottom: 18 }}>
              <div style={{ width: 28, height: 28 }}>
                <Penguin size={28} />
              </div>
              <span
                style={{
                  fontFamily: "var(--font-kanit), 'Kanit', sans-serif",
                  fontWeight: 700,
                  fontSize: 13,
                  letterSpacing: '0.12em',
                  textTransform: 'uppercase',
                  color: 'rgba(255,255,255,0.85)',
                }}
              >
                Stim Solutions
              </span>
            </div>
            <p
              style={{
                color: 'rgba(255,255,255,0.28)',
                fontSize: 13,
                lineHeight: 1.7,
                maxWidth: 240,
                fontWeight: 300,
              }}
            >
              Where tech meets creativity. Building bold digital experiences for ambitious brands
              worldwide.
            </p>
            <div style={{ display: 'flex', gap: 8, marginTop: 22 }}>
              {SOCIALS.map((s) => (
                <a
                  key={s}
                  href="#"
                  style={{
                    width: 32,
                    height: 32,
                    borderRadius: '50%',
                    border: '1px solid rgba(255,255,255,0.1)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: 11,
                    color: 'rgba(255,255,255,0.45)',
                    textDecoration: 'none',
                    transition: 'border-color 0.2s, color 0.2s',
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.borderColor = 'rgba(255,255,255,0.3)'
                    e.currentTarget.style.color = 'rgba(255,255,255,0.8)'
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.borderColor = 'rgba(255,255,255,0.1)'
                    e.currentTarget.style.color = 'rgba(255,255,255,0.45)'
                  }}
                >
                  {s}
                </a>
              ))}
            </div>
          </div>

          {COLS.map(({ t, ls }) => (
            <div key={t}>
              <div
                style={{
                  fontSize: 11,
                  fontWeight: 600,
                  letterSpacing: '0.12em',
                  textTransform: 'uppercase',
                  color: 'rgba(255,255,255,0.55)',
                  marginBottom: 18,
                }}
              >
                {t}
              </div>
              <ul style={{ listStyle: 'none', display: 'flex', flexDirection: 'column', gap: 10 }}>
                {ls.map(({ label, href }) => (
                  <li key={label}>
                    {href ? (
                      <a href={href} className="f-link">
                        {label}
                      </a>
                    ) : (
                      <span className="f-link" style={{ cursor: 'default' }}>
                        {label}
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div
          style={{
            borderTop: '1px solid rgba(255,255,255,0.06)',
            paddingTop: 24,
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: 12,
          }}
        >
          <span style={{ color: 'rgba(255,255,255,0.18)', fontSize: 12 }}>
            © 2025 Stim Solutions. All rights reserved.
          </span>
          <div style={{ display: 'flex', gap: 20 }}>
            {['Privacy Policy', 'Terms of Service'].map((l) => (
              <a key={l} href="#" className="f-link" style={{ fontSize: 12 }}>
                {l}
              </a>
            ))}
          </div>
        </div>
      </div>
    </footer>
  )
}
