'use client'

import { useState } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import Penguin from './Penguin'

const NAV_LINKS = ['About', 'Services', 'Projects', 'Pricing', 'Team', 'Contact'] as const

interface NavbarProps {
  ready: boolean
}

export default function Navbar({ ready }: NavbarProps) {
  const [menuOpen, setMenuOpen] = useState(false)
  const prefersReduced = useReducedMotion()

  return (
    <motion.header
      className="nav-blur"
      initial={prefersReduced ? false : { opacity: 0, y: -10 }}
      animate={ready || prefersReduced ? { opacity: 1, y: 0 } : {}}
      transition={prefersReduced ? { duration: 0 } : { duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
      style={{ position: 'sticky', top: 0, zIndex: 100, padding: '0 clamp(20px,4vw,52px)' }}
    >
      <div
        style={{
          maxWidth: 1200,
          margin: '0 auto',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          height: 56,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexShrink: 0 }}>
          <div style={{ width: 28, height: 28 }}>
            <Penguin size={28} />
          </div>
          <span
            style={{
              fontFamily: "var(--font-kanit), 'Kanit', sans-serif",
              fontWeight: 700,
              fontSize: 14,
              letterSpacing: '0.1em',
              textTransform: 'uppercase',
              color: 'rgba(255,255,255,0.9)',
              whiteSpace: 'nowrap',
            }}
          >
            Stim Solutions
          </span>
        </div>

        <nav className="nav-desktop-links" aria-label="Primary">
          {NAV_LINKS.map((l) => (
            <a key={l} href={`#${l.toLowerCase()}`} className="nav-link">
              {l}
            </a>
          ))}
        </nav>

        <a
          href="#contact"
          className="btn-primary nav-desktop-cta"
          style={{ fontSize: 13, padding: '9px 20px' }}
        >
          Get in Touch
        </a>

        <button
          type="button"
          className="nav-mobile-toggle"
          aria-expanded={menuOpen}
          aria-controls="mobile-nav-menu"
          aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
          onClick={() => setMenuOpen((prev) => !prev)}
        >
          {menuOpen ? '✕' : '☰'}
        </button>
      </div>

      {menuOpen && (
        <nav id="mobile-nav-menu" className="nav-mobile-drawer" aria-label="Mobile navigation">
          {NAV_LINKS.map((l) => (
            <a
              key={l}
              href={`#${l.toLowerCase()}`}
              className="nav-link"
              onClick={() => setMenuOpen(false)}
            >
              {l}
            </a>
          ))}
          <a
            href="#contact"
            className="btn-primary"
            style={{ fontSize: 13, padding: '9px 20px', alignSelf: 'flex-start' }}
            onClick={() => setMenuOpen(false)}
          >
            Get in Touch
          </a>
        </nav>
      )}
    </motion.header>
  )
}
