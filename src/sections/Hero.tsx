'use client'

import { useState, useEffect } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import Navbar, { type VisibleSections } from '@/components/public/Navbar'
import Penguin from '@/components/public/Penguin'
import Magnet from '@/components/public/Magnet'
import type { PublicHeroStat } from '@/lib/services/public-content'

const TICKER_ITEMS = [
  'Web Design',
  'Development',
  'UI / UX',
  'Branding',
  'Mobile Apps',
  'AI & Automation',
  'Motion Design',
  'Strategy',
] as const

interface HeroProps {
  companyName: string
  eyebrow: string
  headline: string
  subheadline: string
  stats: PublicHeroStat[]
  visibleSections: VisibleSections
}

export default function Hero({
  companyName,
  eyebrow,
  headline,
  subheadline,
  stats,
  visibleSections,
}: HeroProps) {
  const [ready, setReady] = useState(false)
  const prefersReduced = useReducedMotion()

  useEffect(() => {
    const t = setTimeout(() => setReady(true), 80)
    return () => clearTimeout(t)
  }, [])

  const ease = [0.22, 1, 0.36, 1] as const
  const up = (d: number) => ({
    initial: prefersReduced ? false : { opacity: 0, y: 20 },
    animate: ready || prefersReduced ? { opacity: 1, y: 0 } : {},
    transition: prefersReduced ? { duration: 0 } : { duration: 0.8, delay: d, ease },
  })

  const headlineLines = headline.split('\n').filter(Boolean)

  return (
    <section
      style={{
        minHeight: '100vh',
        background: 'var(--black)',
        display: 'flex',
        flexDirection: 'column',
        position: 'relative',
        overflow: 'hidden',
      }}
    >
      {/* Ambient orbs */}
      <div
        className="orb"
        style={{
          width: 600,
          height: 600,
          background: 'radial-gradient(circle, rgba(0,113,227,0.08) 0%, transparent 70%)',
          top: -200,
          left: '50%',
          transform: 'translateX(-50%)',
        }}
      />
      <div
        className="orb"
        style={{
          width: 300,
          height: 300,
          background: 'radial-gradient(circle, rgba(52,170,220,0.06) 0%, transparent 70%)',
          bottom: '10%',
          right: '5%',
        }}
      />

      <Navbar ready={ready} companyName={companyName} visibleSections={visibleSections} />

      {/* Body */}
      <div
        style={{
          flex: 1,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          padding: 'clamp(60px,8vh,100px) clamp(20px,4vw,52px) 0',
          position: 'relative',
          zIndex: 2,
          textAlign: 'center',
        }}
      >
        {/* Eyebrow */}
        <motion.div {...up(0.1)} style={{ marginBottom: 32 }}>
          <span
            className="label"
            style={{ display: 'flex', alignItems: 'center', gap: 8, justifyContent: 'center' }}
          >
            <span
              style={{
                width: 6,
                height: 6,
                borderRadius: '50%',
                background: 'var(--accent)',
                display: 'inline-block',
              }}
            />
            {eyebrow}
          </span>
        </motion.div>

        {/* Headline */}
        <div style={{ overflow: 'hidden', marginBottom: 28 }}>
          <motion.h1
            className="display hero-gradient"
            initial={prefersReduced ? false : { opacity: 0, y: 60 }}
            animate={ready || prefersReduced ? { opacity: 1, y: 0 } : {}}
            transition={prefersReduced ? { duration: 0 } : { duration: 1, delay: 0.2, ease }}
            style={{ fontSize: 'clamp(3.5rem,11vw,10rem)', textTransform: 'uppercase' }}
          >
            {headlineLines.map((line, idx) => (
              <span key={idx}>
                {idx > 0 && <br />}
                {line}
              </span>
            ))}
          </motion.h1>
        </div>

        {/* Sub */}
        <motion.p
          {...up(0.45)}
          style={{
            color: 'rgba(255,255,255,0.62)',
            fontWeight: 300,
            fontSize: 'clamp(0.95rem,1.6vw,1.15rem)',
            lineHeight: 1.7,
            maxWidth: 520,
            marginBottom: 44,
          }}
        >
          {subheadline}
        </motion.p>

        {/* CTA buttons */}
        <motion.div
          {...up(0.58)}
          style={{
            display: 'flex',
            gap: 14,
            flexWrap: 'wrap',
            justifyContent: 'center',
            marginBottom: stats.length > 0 ? 72 : 56,
          }}
        >
          <a href="#contact" className="btn-primary" style={{ fontSize: 15, padding: '14px 32px' }}>
            Start a Project
          </a>
          <a
            href={visibleSections.projects ? '#projects' : '#services'}
            className="btn-secondary"
            style={{ fontSize: 15, padding: '14px 32px' }}
          >
            {visibleSections.projects ? 'View Work →' : 'Explore Services →'}
          </a>
        </motion.div>

        {/* Published Stats */}
        {stats.length > 0 && (
          <motion.div
            {...up(0.68)}
            style={{
              display: 'flex',
              gap: 'clamp(32px,6vw,80px)',
              justifyContent: 'center',
              flexWrap: 'wrap',
              marginBottom: 72,
            }}
          >
            {stats.map((stat) => (
              <div key={stat.id} style={{ textAlign: 'center' }}>
                <div
                  className="display"
                  style={{
                    fontSize: 'clamp(2rem,4vw,3rem)',
                    color: 'rgba(255,255,255,0.9)',
                    lineHeight: 1,
                  }}
                >
                  {stat.value}
                </div>
                <div
                  style={{
                    fontSize: 12,
                    color: 'rgba(255,255,255,0.52)',
                    marginTop: 6,
                    letterSpacing: '0.04em',
                  }}
                >
                  {stat.label}
                </div>
              </div>
            ))}
          </motion.div>
        )}

        {/* Penguin */}
        <motion.div
          initial={prefersReduced ? false : { opacity: 0, y: 40, scale: 0.9 }}
          animate={ready || prefersReduced ? { opacity: 1, y: 0, scale: 1 } : {}}
          transition={prefersReduced ? { duration: 0 } : { duration: 1.1, delay: 0.3, ease }}
          style={{ position: 'relative' }}
        >
          <Magnet strength={5}>
            <motion.div
              animate={prefersReduced ? undefined : { y: [0, -10, 0] }}
              transition={
                prefersReduced ? undefined : { duration: 4, repeat: Infinity, ease: 'easeInOut' }
              }
              style={{
                filter:
                  'drop-shadow(0 0 60px rgba(0,113,227,0.35)) drop-shadow(0 0 120px rgba(52,170,220,0.15))',
              }}
            >
              <Penguin size="css" className="hero-penguin-size" />
            </motion.div>
          </Magnet>
          {/* Platform glow */}
          <div
            style={{
              position: 'absolute',
              bottom: -20,
              left: '50%',
              transform: 'translateX(-50%)',
              width: '70%',
              height: 24,
              background: 'radial-gradient(ellipse, rgba(0,113,227,0.25) 0%, transparent 80%)',
              filter: 'blur(8px)',
            }}
          />
        </motion.div>
      </div>

      {/* Ticker */}
      <div className="ticker-wrap">
        <div className="ticker-track" style={{ padding: '14px 0' }}>
          {[...TICKER_ITEMS, ...TICKER_ITEMS, ...TICKER_ITEMS, ...TICKER_ITEMS].map((s, i) => (
            <span
              key={i}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                color: 'rgba(255,255,255,0.42)',
                fontSize: 11,
                letterSpacing: '0.14em',
                textTransform: 'uppercase',
                fontWeight: 500,
                whiteSpace: 'nowrap',
              }}
            >
              <span style={{ padding: '0 28px' }}>{s}</span>
              <span style={{ color: 'rgba(255,255,255,0.18)', fontSize: 8 }}>◆</span>
            </span>
          ))}
        </div>
      </div>
    </section>
  )
}
