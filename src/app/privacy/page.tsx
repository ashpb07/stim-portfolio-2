import type { Metadata } from 'next'
import Link from 'next/link'
import Navbar from '@/components/public/Navbar'
import Footer from '@/components/public/Footer'
import { isDatabaseConfigured } from '@/db'
import { getPublicHomeData } from '@/lib/services/public-content'

export const metadata: Metadata = {
  title: 'Privacy Policy (Draft) — Stim Solutions',
  description: 'Draft Privacy Policy for Stim Solutions, pending legal review.',
  alternates: { canonical: '/privacy' },
}

export default async function PrivacyPolicyPage() {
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
          Privacy Policy
        </h1>
        <p style={{ color: 'rgba(255,255,255,0.68)', lineHeight: 1.8, marginBottom: 24 }}>
          Stim Solutions respects your privacy. This policy outlines what information is collected
          when you visit this website or submit a project enquiry.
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
              1. Information We Collect
            </h2>
            <p>
              When you submit the contact form, we collect your name, email address, project type,
              and message. For abuse prevention and rate limiting, we process a one-way
              cryptographic hash of your IP address and basic browser user-agent metadata.
            </p>
          </div>
          <div>
            <h2 className="display" style={{ fontSize: '1.35rem', color: '#fff', marginBottom: 8 }}>
              2. How We Use Information
            </h2>
            <p>
              Enquiry details are stored in our database and used solely to respond to your project
              request and communicate with you via transactional email.
            </p>
          </div>
          <div>
            <h2 className="display" style={{ fontSize: '1.35rem', color: '#fff', marginBottom: 8 }}>
              3. Service Providers &amp; Cookies
            </h2>
            <p>
              We host our application on Vercel, database on Neon PostgreSQL, media assets on
              Cloudinary, and transactional emails via Resend. Public visitors are not tracked with
              advertising cookies; essential session cookies are used only for authenticated staff
              signing in to the admin dashboard.
            </p>
          </div>
          <div>
            <h2 className="display" style={{ fontSize: '1.35rem', color: '#fff', marginBottom: 8 }}>
              4. Data Retention &amp; Contact
            </h2>
            <p>
              To request access, correction, or deletion of your submitted enquiry data, contact us
              through the{' '}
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
