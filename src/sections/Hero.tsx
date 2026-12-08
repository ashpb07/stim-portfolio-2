'use client'

import { useState, useEffect } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import BracketLabel from '@/components/public/BracketLabel'
import FluidHeadline from '@/components/public/FluidHeadline'
import type { VisibleSections } from '@/lib/navigation/site-nav'
import type { PublicHeroStat } from '@/lib/services/public-content'

interface HeroProps {
  eyebrow: string
  headline: string
  stats: PublicHeroStat[]
  visibleSections: VisibleSections
}

export default function Hero({ eyebrow, headline, stats, visibleSections }: HeroProps) {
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
      id="hero"
      data-nav-theme="dark"
      style={{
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

      {/* Body */}
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          padding:
            'calc(var(--nav-height) + clamp(24px,4vh,52px)) clamp(18px,4vw,52px) clamp(40px,5.5vh,68px)',
          position: 'relative',
          zIndex: 2,
          textAlign: 'center',
        }}
      >
        {/* Headline */}
        <div style={{ overflow: 'hidden', marginBottom: 28 }}>
          <motion.div
            initial={prefersReduced ? false : { y: 24 }}
            animate={ready || prefersReduced ? { y: 0 } : {}}
            transition={prefersReduced ? { duration: 0 } : { duration: 0.85, delay: 0.05, ease }}
          >
            <FluidHeadline
              lines={headlineLines}
              className="display"
              style={{ fontSize: 'clamp(3.5rem,11vw,10rem)', textTransform: 'uppercase' }}
            />
          </motion.div>
        </div>

        {/* Bracketed descriptor label */}
        <motion.div
          className="hero-bracket-label-motion"
          initial={prefersReduced ? false : { opacity: 0, y: 8 }}
          animate={ready || prefersReduced ? { opacity: 1, y: 0 } : {}}
          transition={prefersReduced ? { duration: 0 } : { duration: 0.5, delay: 0.45, ease }}
          style={{
            marginBottom: 36,
            width: '100%',
            display: 'flex',
            justifyContent: 'center',
          }}
        >
          <BracketLabel text={eyebrow} className="hero-bracket-label" />
        </motion.div>

        {/* CTA buttons */}
        <motion.div
          {...up(0.58)}
          style={{
            display: 'flex',
            gap: 14,
            flexWrap: 'wrap',
            justifyContent: 'center',
            marginBottom: stats.length > 0 ? 56 : 0,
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
      </div>
    </section>
  )
}
