'use client'

import type { CSSProperties } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import FadeIn from '@/components/public/FadeIn'
import RevealText from '@/components/public/RevealText'
import MediaRenderer from '@/components/public/MediaRenderer'
import type { ResolvedMediaAsset } from '@/lib/services/public-content'

interface FloatImgProps {
  asset: ResolvedMediaAsset
  style: CSSProperties
  delay?: number
  dy?: number
}

function FloatImg({ asset, style, delay = 0, dy = 8 }: FloatImgProps) {
  const prefersReduced = useReducedMotion()

  return (
    <motion.div
      animate={prefersReduced ? undefined : { y: [0, -dy, 0] }}
      transition={
        prefersReduced
          ? undefined
          : { duration: 5 + delay, repeat: Infinity, ease: 'easeInOut', delay }
      }
      style={{ filter: 'drop-shadow(0 20px 40px rgba(0,0,0,0.5))', ...style }}
    >
      <MediaRenderer
        asset={asset}
        alt=""
        width={200}
        height={200}
        style={{ width: '100%', height: 'auto', display: 'block' }}
      />
    </motion.div>
  )
}

interface AboutProps {
  eyebrow: string
  title: string
  text: string
  decorativeImages: {
    moon: ResolvedMediaAsset | null
    p59: ResolvedMediaAsset | null
    lego: ResolvedMediaAsset | null
    grp: ResolvedMediaAsset | null
  }
}

const ABOUT_EMPHASIS_PHRASES = ['web design', 'development', 'branding', 'AI'] as const

export default function About({ eyebrow, title, text, decorativeImages }: AboutProps) {
  return (
    <section
      id="about"
      data-nav-theme="dark"
      style={{
        background: 'var(--black)',
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        position: 'relative',
        overflow: 'hidden',
        padding: 'clamp(80px,10vw,140px) clamp(18px,5vw,52px)',
      }}
    >
      {/* Ambient */}
      <div
        className="orb"
        style={{
          width: 500,
          height: 500,
          background: 'radial-gradient(circle, rgba(0,113,227,0.06) 0%, transparent 70%)',
          top: '50%',
          left: '50%',
          transform: 'translate(-50%,-50%)',
        }}
      />

      {/* Corner 3D objects */}
      {decorativeImages.moon && (
        <FadeIn
          delay={0.1}
          x={-60}
          y={0}
          duration={0.9}
          style={{ position: 'absolute', top: '5%', left: 'clamp(8px,3vw,48px)' }}
        >
          <FloatImg
            asset={decorativeImages.moon}
            style={{ width: 'clamp(80px,10vw,190px)' }}
            delay={0}
          />
        </FadeIn>
      )}
      {decorativeImages.p59 && (
        <FadeIn
          delay={0.2}
          x={-60}
          y={0}
          duration={0.9}
          style={{ position: 'absolute', bottom: '7%', left: 'clamp(12px,6vw,80px)' }}
        >
          <FloatImg
            asset={decorativeImages.p59}
            style={{ width: 'clamp(64px,8vw,160px)' }}
            delay={1}
            dy={10}
          />
        </FadeIn>
      )}
      {decorativeImages.lego && (
        <FadeIn
          delay={0.15}
          x={60}
          y={0}
          duration={0.9}
          style={{ position: 'absolute', top: '5%', right: 'clamp(8px,3vw,48px)' }}
        >
          <FloatImg
            asset={decorativeImages.lego}
            style={{ width: 'clamp(80px,10vw,190px)' }}
            delay={0.5}
          />
        </FadeIn>
      )}
      {decorativeImages.grp && (
        <FadeIn
          delay={0.25}
          x={60}
          y={0}
          duration={0.9}
          style={{ position: 'absolute', bottom: '7%', right: 'clamp(12px,6vw,80px)' }}
        >
          <FloatImg
            asset={decorativeImages.grp}
            style={{ width: 'clamp(88px,11vw,200px)' }}
            delay={1.5}
            dy={12}
          />
        </FadeIn>
      )}

      {/* Content */}
      <div
        style={{
          textAlign: 'center',
          width: '100%',
          maxWidth: 960,
          position: 'relative',
          zIndex: 2,
        }}
      >
        <FadeIn delay={0} y={40}>
          <span className="label" style={{ display: 'inline-block', marginBottom: 24 }}>
            {eyebrow}
          </span>
          <h2
            className="display hero-gradient"
            style={{
              fontSize: 'clamp(3.5rem,11vw,130px)',
              textTransform: 'uppercase',
              marginBottom: 'clamp(28px,4vw,52px)',
            }}
          >
            {title}
          </h2>
        </FadeIn>

        <RevealText
          text={text}
          className="about-body-text"
          highlightPhrases={ABOUT_EMPHASIS_PHRASES}
          style={{
            color: 'rgba(255,255,255,0.68)',
            fontWeight: 300,
            marginBottom: 'clamp(44px,6vw,76px)',
          }}
        />

        <FadeIn delay={0.2} y={16}>
          <a href="#contact" className="btn-primary" style={{ fontSize: 15, padding: '14px 36px' }}>
            Start a Project
          </a>
        </FadeIn>
      </div>
    </section>
  )
}
