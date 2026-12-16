import type { Metadata } from 'next'
import Link from 'next/link'
import Navbar from '@/components/public/Navbar'
import Footer from '@/components/public/Footer'
import { isDatabaseConfigured } from '@/db'
import { getPublicHomeData } from '@/lib/services/public-content'

export const metadata: Metadata = {
  title: 'Terms of Service (Draft) — Stim Solutions',
  description: 'Draft Terms of Service for Stim Solutions, pending legal review.',
  alternates: { canonical: '/terms' },
}

export default async function TermsOfServicePage() {
  let serviceTitles: string[] = []
  let tagline = 'Build. Scale. Grow.'
  if (isDatabaseConfigured()) {
    try {
      const homeData = await getPublicHomeData()
      serviceTitles = homeData.services.map((s) => s.name)
      tagline = homeData.settings.tagline
    } catch {
      // Fallback safely when DB is unavailable
    }
  }

  return (
    <div
      data-nav-theme="dark"
      style={{ background: 'var(--black)', minHeight: '100vh', color: 'var(--white)' }}
    >
      <Navbar basePath="/" initialTheme="dark" serviceTitles={serviceTitles} tagline={tagline} />
      <main
        id="main-content"
        style={{
          maxWidth: 780,
          margin: '0 auto',
          padding: 'calc(var(--nav-height) + 40px) 20px 120px',
        }}
      >
        <div
          role="note"
          style={{
            padding: '12px 16px',
            borderRadius: 12,
            background: 'rgba(245,158,11,0.12)',
            border: '1px solid rgba(245,158,11,0.35)',
            color: '#fcd34d',
            fontSize: 13,
            marginBottom: 28,
          }}
        >
          <strong>DRAFT — Pending Legal Review:</strong> This document is a draft template prepared
          for review and customization by Stim Solutions prior to production launch.
        </div>

        <h1
          className="display hero-gradient"
          style={{ fontSize: 'clamp(2.5rem,6vw,4rem)', marginBottom: 20 }}
        >
          Terms of Service
        </h1>
        <p style={{ color: 'rgba(255,255,255,0.68)', lineHeight: 1.8, marginBottom: 24 }}>
          By accessing the Stim Solutions website, you agree to the draft terms outlined below.
        </p>

        <section
          style={{
            display: 'grid',
            gap: 20,
            color: 'rgba(255,255,255,0.75)',
            lineHeight: 1.8,
            fontSize: 15,
          }}
        >
          <div>
            <h2 className="display" style={{ fontSize: '1.35rem', color: '#fff', marginBottom: 8 }}>
              1. Informational Showcase &amp; Proposals
            </h2>
            <p>
              Content, case studies, and indicative pricing tiers displayed on this site are
              provided for general informational purposes and do not constitute a binding commercial
              offer until confirmed in a mutually signed statement of work.
            </p>
          </div>
          <div>
            <h2 className="display" style={{ fontSize: '1.35rem', color: '#fff', marginBottom: 8 }}>
              2. Intellectual Property
            </h2>
            <p>
              All original agency branding, copy, source code, and case study materials remain the
              property of Stim Solutions or their respective owners and may not be reproduced
              without permission.
            </p>
          </div>
          <div>
            <h2 className="display" style={{ fontSize: '1.35rem', color: '#fff', marginBottom: 8 }}>
              3. Acceptable Use
            </h2>
            <p>
              Automated scraping, spam submissions, and unauthorized access attempts against
              administrative endpoints are prohibited.
            </p>
          </div>
          <div>
            <h2 className="display" style={{ fontSize: '1.35rem', color: '#fff', marginBottom: 8 }}>
              4. Contact
            </h2>
            <p>
              Questions regarding these draft terms can be directed via our{' '}
              <Link href="/#contact" style={{ color: 'var(--accent-2)' }}>
                contact form
              </Link>
              .
            </p>
          </div>
        </section>
      </main>
      <Footer basePath="/" />
    </div>
  )
}
