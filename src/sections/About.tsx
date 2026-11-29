'use client'

import type { CSSProperties } from 'react'
import Image from 'next/image'
import { motion, useReducedMotion } from 'framer-motion'
import FadeIn from '@/components/public/FadeIn'
import RevealText from '@/components/public/RevealText'

const IMGS = {
  moon: 'https://shrug-person-78902957.figma.site/_components/v2/ebb2b8f25d8e24d5f0a5ca8af4c950de81aa2fd7/moon_icon.11395d36.png',
  p59: 'https://shrug-person-78902957.figma.site/_components/v2/ebb2b8f25d8e24d5f0a5ca8af4c950de81aa2fd7/p59_1.4659672e.png',
  lego: 'https://shrug-person-78902957.figma.site/_components/v2/ebb2b8f25d8e24d5f0a5ca8af4c950de81aa2fd7/lego_icon-1.703bb594.png',
  grp: 'https://shrug-person-78902957.figma.site/_components/v2/ebb2b8f25d8e24d5f0a5ca8af4c950de81aa2fd7/Group_134-1.2e04f3ce.png',
} as const

interface FloatImgProps {
  src: string
  style: CSSProperties
  delay?: number
  dy?: number
}

function FloatImg({ src, style, delay = 0, dy = 8 }: FloatImgProps) {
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
      <Image
        src={src}
        alt=""
        width={200}
        height={200}
        unoptimized
        style={{ width: '100%', height: 'auto', display: 'block' }}
      />
    </motion.div>
  )
}

const ABOUT_TEXT =
  'Stim Solutions is a tech-creative agency with over five years of crafting exceptional digital experiences. We focus on web design, development, branding, and AI — working with businesses that aim to stand out and present their best image. Whether you are a startup finding your voice or an enterprise scaling your digital presence, we bring the same obsessive care to every project. Let us build something incredible together.'

export default function About() {
  return (
    <section
      id="about"
      style={{
        background: 'var(--black)',
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        position: 'relative',
        overflow: 'hidden',
        padding: 'clamp(80px,10vw,140px) clamp(20px,5vw,52px)',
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
      <FadeIn
        delay={0.1}
        x={-60}
        y={0}
        duration={0.9}
        style={{ position: 'absolute', top: '5%', left: 'clamp(8px,3vw,48px)' }}
      >
        <FloatImg src={IMGS.moon} style={{ width: 'clamp(80px,10vw,190px)' }} delay={0} />
      </FadeIn>
      <FadeIn
        delay={0.2}
        x={-60}
        y={0}
        duration={0.9}
        style={{ position: 'absolute', bottom: '7%', left: 'clamp(12px,6vw,80px)' }}
      >
        <FloatImg src={IMGS.p59} style={{ width: 'clamp(64px,8vw,160px)' }} delay={1} dy={10} />
      </FadeIn>
      <FadeIn
        delay={0.15}
        x={60}
        y={0}
        duration={0.9}
        style={{ position: 'absolute', top: '5%', right: 'clamp(8px,3vw,48px)' }}
      >
        <FloatImg src={IMGS.lego} style={{ width: 'clamp(80px,10vw,190px)' }} delay={0.5} />
      </FadeIn>
      <FadeIn
        delay={0.25}
        x={60}
        y={0}
        duration={0.9}
        style={{ position: 'absolute', bottom: '7%', right: 'clamp(12px,6vw,80px)' }}
      >
        <FloatImg src={IMGS.grp} style={{ width: 'clamp(88px,11vw,200px)' }} delay={1.5} dy={12} />
      </FadeIn>

      {/* Content */}
      <div style={{ textAlign: 'center', maxWidth: 680, position: 'relative', zIndex: 2 }}>
        <FadeIn delay={0} y={40}>
          <span className="label" style={{ display: 'inline-block', marginBottom: 24 }}>
            About Us
          </span>
          <h2
            className="display hero-gradient"
            style={{
              fontSize: 'clamp(3.5rem,11vw,130px)',
              textTransform: 'uppercase',
              marginBottom: 'clamp(28px,4vw,52px)',
            }}
          >
            About Us
          </h2>
        </FadeIn>

        <RevealText
          text={ABOUT_TEXT}
          style={{
            color: 'rgba(255,255,255,0.55)',
            fontWeight: 300,
            lineHeight: 1.8,
            fontSize: 'clamp(1rem,1.7vw,1.22rem)',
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
