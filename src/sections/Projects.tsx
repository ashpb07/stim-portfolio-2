'use client'

import { useRef } from 'react'
import Link from 'next/link'
import { motion, useReducedMotion, useScroll, useTransform } from 'framer-motion'
import FadeIn from '@/components/public/FadeIn'
import MediaRenderer from '@/components/public/MediaRenderer'
import type { PublicProject } from '@/lib/services/public-content'

function ProjectCard({ p, index, total }: { p: PublicProject; index: number; total: number }) {
  const ref = useRef<HTMLDivElement>(null)
  const prefersReduced = useReducedMotion()
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start end', 'end start'] })
  const scale = useTransform(scrollYProgress, [0, 1], [1, 1 - (total - 1 - index) * 0.03])

  const c1a = p.media.find((m) => m.slot === 'c1a') ?? p.media[0]
  const c1b = p.media.find((m) => m.slot === 'c1b') ?? p.media[1]
  const c2 = p.media.find((m) => m.slot === 'c2') ?? p.media[2] ?? p.media[0]

  return (
    <div ref={ref} style={{ height: '85vh' }}>
      <motion.div
        className="proj-card"
        style={{
          scale: prefersReduced ? 1 : scale,
          position: 'sticky',
          top: `calc(80px + ${index * 28}px)`,
          transformOrigin: 'top center',
          willChange: prefersReduced ? undefined : 'transform',
        }}
      >
        {/* Header */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: 'clamp(16px,2vw,28px)',
            flexWrap: 'wrap',
            gap: 12,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 'clamp(12px,2vw,28px)' }}>
            <span
              className="display"
              style={{
                fontSize: 'clamp(2rem,5.5vw,80px)',
                color: 'rgba(255,255,255,0.16)',
                lineHeight: 1,
              }}
            >
              {p.numberLabel}
            </span>
            <div>
              <div
                style={{
                  fontSize: 11,
                  fontWeight: 500,
                  letterSpacing: '0.12em',
                  textTransform: 'uppercase',
                  color: 'rgba(255,255,255,0.5)',
                  marginBottom: 4,
                }}
              >
                {p.category}
              </div>
              <div
                className="display"
                style={{ fontSize: 'clamp(1rem,2vw,1.75rem)', color: 'rgba(255,255,255,0.92)' }}
              >
                {p.title}
              </div>
            </div>
          </div>
          <Link
            href={`/projects/${p.slug}`}
            className="btn-secondary"
            style={{ fontSize: 13, padding: '10px 24px' }}
          >
            View Case Study
          </Link>
        </div>

        <div className="divider-d" style={{ margin: '0 clamp(16px,2vw,28px)' }} />

        {/* Image grid */}
        {p.media.length > 0 && (
          <div className="proj-img-grid">
            <div style={{ display: 'flex', flexDirection: 'column', gap: 'clamp(8px,1vw,14px)' }}>
              {c1a && (
                <MediaRenderer
                  asset={c1a.asset}
                  alt={c1a.asset.altText || `${p.title} preview 1`}
                  width={640}
                  height={400}
                  style={{
                    width: '100%',
                    height: 'clamp(110px,13vw,200px)',
                    objectFit: 'cover',
                    borderRadius: 'clamp(14px,2vw,24px)',
                    display: 'block',
                  }}
                />
              )}
              {c1b && (
                <MediaRenderer
                  asset={c1b.asset}
                  alt={c1b.asset.altText || `${p.title} preview 2`}
                  width={640}
                  height={480}
                  style={{
                    width: '100%',
                    height: 'clamp(140px,17vw,280px)',
                    objectFit: 'cover',
                    borderRadius: 'clamp(14px,2vw,24px)',
                    display: 'block',
                  }}
                />
              )}
            </div>
            {c2 && (
              <MediaRenderer
                asset={c2.asset}
                alt={c2.asset.altText || `${p.title} main showcase`}
                width={1280}
                height={900}
                style={{
                  width: '100%',
                  height: 'clamp(260px,32vw,500px)',
                  objectFit: 'cover',
                  borderRadius: 'clamp(14px,2vw,24px)',
                  display: 'block',
                }}
              />
            )}
          </div>
        )}
      </motion.div>
    </div>
  )
}

interface ProjectsProps {
  items: PublicProject[]
}

export default function Projects({ items }: ProjectsProps) {
  if (items.length === 0) {
    return null
  }

  return (
    <section
      id="projects"
      style={{
        background: 'var(--black)',
        borderRadius: 'var(--r-section) var(--r-section) 0 0',
        marginTop: 'clamp(-28px,-3.5vw,-48px)',
        position: 'relative',
        zIndex: 10,
        padding: 'clamp(60px,8vw,120px) clamp(20px,4vw,48px) clamp(80px,10vw,160px)',
      }}
    >
      <div style={{ maxWidth: 1060, margin: '0 auto' }}>
        <FadeIn>
          <div
            style={{
              display: 'flex',
              alignItems: 'flex-end',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: 16,
              marginBottom: 'clamp(40px,6vw,88px)',
            }}
          >
            <div>
              <span className="label" style={{ display: 'inline-block', marginBottom: 16 }}>
                Our Work
              </span>
              <h2
                className="display hero-gradient"
                style={{
                  fontSize: 'clamp(3.5rem,10vw,120px)',
                  textTransform: 'uppercase',
                }}
              >
                Projects
              </h2>
            </div>
            <Link
              href="/projects"
              className="btn-secondary"
              style={{ fontSize: 13, padding: '10px 22px' }}
            >
              All Case Studies →
            </Link>
          </div>
        </FadeIn>
        {items.map((p, i) => (
          <ProjectCard key={p.id} p={p} index={i} total={items.length} />
        ))}
      </div>
    </section>
  )
}
