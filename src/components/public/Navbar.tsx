'use client'

import { useState } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { motion, useReducedMotion } from 'framer-motion'

export interface VisibleSections {
  about?: boolean
  process?: boolean
  services?: boolean
  products?: boolean
  projects?: boolean
  pricing?: boolean
  team?: boolean
  testimonials?: boolean
  contact?: boolean
}

interface NavbarProps {
  ready?: boolean
  companyName?: string
  visibleSections?: VisibleSections
  basePath?: '' | '/'
}

export default function Navbar({
  ready = true,
  companyName = 'Stim Solutions',
  visibleSections = {
    about: true,
    process: false,
    services: true,
    products: false,
    projects: false,
    pricing: false,
    team: false,
    testimonials: false,
    contact: true,
  },
  basePath = '',
}: NavbarProps) {
  const [menuOpen, setMenuOpen] = useState(false)
  const prefersReduced = useReducedMotion()

  const navLinks = [
    visibleSections.about !== false ? { label: 'About', href: `${basePath}#about` } : null,
    visibleSections.process ? { label: 'Process', href: `${basePath}#process` } : null,
    visibleSections.services !== false ? { label: 'Services', href: `${basePath}#services` } : null,
    visibleSections.products ? { label: 'Products', href: `${basePath}#products` } : null,
    visibleSections.projects ? { label: 'Projects', href: `${basePath}#projects` } : null,
    visibleSections.pricing ? { label: 'Pricing', href: `${basePath}#pricing` } : null,
    visibleSections.team ? { label: 'Team', href: `${basePath}#team` } : null,
    visibleSections.testimonials
      ? { label: 'Testimonials', href: `${basePath}#testimonials` }
      : null,
    visibleSections.contact !== false ? { label: 'Contact', href: `${basePath}#contact` } : null,
  ].filter((item): item is { label: string; href: string } => item !== null)

  return (
    <motion.header
      className="nav-blur"
      initial={prefersReduced ? false : { opacity: 0, y: -10 }}
      animate={ready || prefersReduced ? { opacity: 1, y: 0 } : {}}
      transition={prefersReduced ? { duration: 0 } : { duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
      style={{ position: 'sticky', top: 0, zIndex: 100, padding: '0 clamp(14px,4vw,52px)' }}
    >
      <div
        style={{
          maxWidth: 1200,
          margin: '0 auto',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          height: 58,
          gap: 10,
        }}
      >
        <Link
          href="/"
          aria-label={`${companyName} home`}
          className="brand-pill-nav"
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 8,
            flexShrink: 1,
            minWidth: 0,
            textDecoration: 'none',
          }}
        >
          <Image
            src="/brand/generated/icon-64.png"
            alt=""
            width={26}
            height={26}
            priority
            unoptimized
            style={{ width: 26, height: 26, display: 'block', flexShrink: 0 }}
          />
          <Image
            src="/brand/generated/wordmark-light.png"
            alt={companyName}
            width={440}
            height={40}
            priority
            unoptimized
            style={{
              height: 14,
              width: 'auto',
              maxWidth: 'clamp(112px, 34vw, 154px)',
              objectFit: 'contain',
              display: 'block',
            }}
          />
        </Link>

        <nav className="nav-desktop-links" aria-label="Primary">
          {navLinks.map((l) => (
            <a key={l.label} href={l.href} className="nav-link">
              {l.label}
            </a>
          ))}
        </nav>

        <a
          href={`${basePath}#contact`}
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
          <Link
            href="/"
            onClick={() => setMenuOpen(false)}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 8,
              alignSelf: 'flex-start',
              textDecoration: 'none',
              marginBottom: 4,
            }}
          >
            <Image
              src="/brand/generated/icon-64.png"
              alt=""
              width={22}
              height={22}
              unoptimized
              style={{ width: 22, height: 22, display: 'block', flexShrink: 0 }}
            />
            <Image
              src="/brand/generated/wordmark-light.png"
              alt=""
              width={440}
              height={40}
              unoptimized
              style={{ height: 12, width: 'auto', display: 'block' }}
            />
          </Link>

          {navLinks.map((l) => (
            <a key={l.label} href={l.href} className="nav-link" onClick={() => setMenuOpen(false)}>
              {l.label}
            </a>
          ))}
          <a
            href={`${basePath}#contact`}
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
