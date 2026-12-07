'use client'

import Image from 'next/image'
import Link from 'next/link'
import type { VisibleSections } from './Navbar'
import type { FooterLinkItem, SocialLinks } from '@/db/schema'

interface FooterProps {
  companyName?: string
  footerTagline?: string
  contactEmail?: string
  contactWebsite?: string
  contactHours?: string
  socialLinks?: SocialLinks
  footerLinks?: FooterLinkItem[]
  services?: Array<{ name: string }>
  visibleSections?: VisibleSections
  basePath?: '' | '/'
}

const SOCIAL_META: Array<{ key: keyof SocialLinks; label: string; ariaLabel: string }> = [
  { key: 'x', label: '𝕏', ariaLabel: 'X (Twitter)' },
  { key: 'linkedin', label: 'in', ariaLabel: 'LinkedIn' },
  { key: 'behance', label: 'Be', ariaLabel: 'Behance' },
  { key: 'github', label: 'gh', ariaLabel: 'GitHub' },
]

export default function Footer({
  companyName = 'Stim Solutions',
  footerTagline = 'Build. Scale. Grow. Building bold digital experiences for ambitious brands worldwide.',
  contactEmail = 'hello@stimsolutions.com',
  contactWebsite = 'www.stimsolutions.com',
  contactHours = 'Mon–Fri, 9am–6pm',
  socialLinks = {},
  footerLinks = [
    { label: 'Privacy Policy', href: '/privacy' },
    { label: 'Terms of Service', href: '/terms' },
  ],
  services = [],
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
}: FooterProps) {
  const activeSocials = SOCIAL_META.filter(({ key }) => {
    const val = socialLinks[key]?.trim()
    return Boolean(val && (val.startsWith('https://') || val.startsWith('http://')))
  })

  const companyLinks = [
    visibleSections.about !== false ? { label: 'About', href: `${basePath}#about` } : null,
    visibleSections.process ? { label: 'Process', href: `${basePath}#process` } : null,
    visibleSections.services !== false ? { label: 'Services', href: `${basePath}#services` } : null,
    visibleSections.products ? { label: 'Products', href: `${basePath}#products` } : null,
    visibleSections.projects ? { label: 'Projects', href: `${basePath}#projects` } : null,
    visibleSections.pricing ? { label: 'Pricing', href: `${basePath}#pricing` } : null,
    visibleSections.team ? { label: 'Team', href: `${basePath}#team` } : null,
    visibleSections.contact !== false ? { label: 'Contact', href: `${basePath}#contact` } : null,
  ].filter((item): item is { label: string; href: string } => item !== null)

  const serviceLinks = services.slice(0, 5).map((s) => ({
    label: s.name,
    href: `${basePath}#services`,
  }))

  const cols = [
    serviceLinks.length > 0
      ? {
          t: 'Services',
          ls: serviceLinks,
        }
      : null,
    {
      t: 'Company',
      ls: companyLinks,
    },
    {
      t: 'Contact',
      ls: [
        { label: contactEmail, href: `${basePath}#contact` },
        { label: contactWebsite, href: `${basePath}#contact` },
        { label: contactHours, href: null },
      ],
    },
  ].filter((col): col is NonNullable<typeof col> => col !== null)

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
            <Link
              href="/"
              style={{
                display: 'inline-block',
                marginBottom: 18,
                textDecoration: 'none',
                maxWidth: '100%',
              }}
            >
              <Image
                src="/brand/generated/wordmark-tagline-light.png"
                alt={`${companyName} — Build. Scale. Grow.`}
                width={600}
                height={100}
                unoptimized
                style={{ width: 204, maxWidth: '100%', height: 'auto', display: 'block' }}
              />
            </Link>
            <p
              style={{
                color: 'rgba(255,255,255,0.58)',
                fontSize: 13,
                lineHeight: 1.7,
                maxWidth: 260,
                fontWeight: 300,
              }}
            >
              {footerTagline}
            </p>
            {activeSocials.length > 0 && (
              <div style={{ display: 'flex', gap: 8, marginTop: 22 }}>
                {activeSocials.map(({ key, label, ariaLabel }) => (
                  <a
                    key={key}
                    href={socialLinks[key]}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={ariaLabel}
                    style={{
                      width: 32,
                      height: 32,
                      borderRadius: '50%',
                      border: '1px solid rgba(255,255,255,0.14)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontSize: 11,
                      color: 'rgba(255,255,255,0.6)',
                      textDecoration: 'none',
                      transition: 'border-color 0.2s, color 0.2s',
                    }}
                  >
                    {label}
                  </a>
                ))}
              </div>
            )}
          </div>

          {cols.map(({ t, ls }) => (
            <div key={t}>
              <div
                style={{
                  fontSize: 11,
                  fontWeight: 600,
                  letterSpacing: '0.12em',
                  textTransform: 'uppercase',
                  color: 'rgba(255,255,255,0.65)',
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
          <span style={{ color: 'rgba(255,255,255,0.56)', fontSize: 12 }}>
            © {new Date().getFullYear()} {companyName}. All rights reserved.
          </span>
          <div style={{ display: 'flex', gap: 20, flexWrap: 'wrap' }}>
            {footerLinks.map((link) =>
              link.href.startsWith('/') ? (
                <Link key={link.label} href={link.href} className="f-link" style={{ fontSize: 12 }}>
                  {link.label}
                </Link>
              ) : (
                <a
                  key={link.label}
                  href={link.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="f-link"
                  style={{ fontSize: 12 }}
                >
                  {link.label}
                </a>
              )
            )}
          </div>
        </div>
      </div>
    </footer>
  )
}
