'use client'

import type { CSSProperties, MouseEvent } from 'react'
import Image from 'next/image'
import BracketLabel from '@/components/public/BracketLabel'
import FadeIn from '@/components/public/FadeIn'
import PricingButton from '@/components/public/PricingButton'
import SectionHeading from '@/components/public/SectionHeading'
import { openStartProjectDialog, preloadStartProjectDialog } from '@/lib/start-project/controller'

const CONTACT_SECTION_THEME_VARS: CSSProperties & Record<`--${string}`, string> = {
  '--contact-bg': 'var(--dark)',
  '--contact-fg': 'var(--text-d1)',
  '--contact-fg-muted': 'var(--text-d2)',
  '--contact-border': 'rgba(255, 255, 255, 0.22)',
  '--contact-border-hover': 'rgba(255, 255, 255, 0.56)',
  '--contact-btn-hover-bg': 'rgba(255, 255, 255, 0.08)',
  '--contact-chip-bg': 'var(--black)',
  '--contact-chip-tile-bg': 'var(--mid)',
  '--contact-chip-border': 'var(--border-d)',
}

export function splitContactHeadlineLines(raw: string): string[] {
  const clean = raw.trim().replace(/\s+/g, ' ')
  if (!clean) return []

  const words = clean.split(' ')
  if (words.length <= 1) return [clean]

  let bestIndex = 1
  let bestDiff = Number.POSITIVE_INFINITY

  for (let i = 1; i < words.length; i += 1) {
    const first = words.slice(0, i).join(' ')
    const second = words.slice(i).join(' ')
    const diff = Math.abs(first.length - second.length)
    if (diff < bestDiff) {
      bestDiff = diff
      bestIndex = i
    }
  }

  return [words.slice(0, bestIndex).join(' '), words.slice(bestIndex).join(' ')]
}

export interface ContactProps {
  contactEmail?: string | null
  contactPhone?: string | null
  heading?: string | null
  eyebrow?: string | null
  sentence?: string | null
}

export default function Contact({
  contactEmail = null,
  contactPhone = null,
  heading = 'Contact',
  eyebrow = "Let's Talk",
  sentence = "Have a project in mind? Tell us about it and we'll get back to you within 24 hours.",
}: ContactProps) {
  const trimmedEmail = typeof contactEmail === 'string' ? contactEmail.trim() : ''
  const trimmedPhone = typeof contactPhone === 'string' ? contactPhone.trim() : ''
  const trimmedHeading = typeof heading === 'string' ? heading.trim() : ''
  const trimmedEyebrow = typeof eyebrow === 'string' ? eyebrow.trim() : ''
  const trimmedSentence = typeof sentence === 'string' ? sentence.trim() : ''

  const headlineLines = splitContactHeadlineLines(trimmedHeading)
  const chipText = trimmedPhone || trimmedEmail
  const chipHref = trimmedPhone
    ? `tel:${trimmedPhone.replace(/[^+\d]/g, '') || trimmedPhone}`
    : trimmedEmail
      ? `mailto:${trimmedEmail}`
      : ''

  const chipDelay = headlineLines.length > 1 ? 0.16 : headlineLines.length === 1 ? 0.08 : 0
  const rightBaseDelay = headlineLines.length > 1 ? 0.16 : headlineLines.length === 1 ? 0.08 : 0

  const handleStartProjectClick = (event: MouseEvent<HTMLAnchorElement | HTMLButtonElement>) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) {
      return
    }
    event.preventDefault()
    openStartProjectDialog(event.currentTarget)
  }

  return (
    <section
      id="contact"
      data-nav-theme="dark"
      aria-labelledby={headlineLines.length > 0 ? 'contact-heading' : undefined}
      className="contact-section"
      style={CONTACT_SECTION_THEME_VARS}
    >
      <div className="contact-container">
        <div className="contact-grid">
          <div className="contact-left">
            {headlineLines.length > 0 && (
              <SectionHeading
                id="contact-heading"
                tone="dark"
                className="contact-heading"
                title={headlineLines.map((line, index) => (
                  <FadeIn
                    key={`${index}-${line}`}
                    as="span"
                    y={12}
                    delay={index * 0.08}
                    className="contact-headline-line"
                  >
                    {line}
                  </FadeIn>
                ))}
              />
            )}

            {chipText.length > 0 && chipHref.length > 0 && (
              <FadeIn y={12} delay={chipDelay}>
                <a
                  href={chipHref}
                  className="contact-chip"
                  data-testid={trimmedPhone ? 'contact-phone-chip' : 'contact-email-chip'}
                >
                  <span className="contact-chip-avatar" aria-hidden="true">
                    <Image
                      src="/brand/generated/icon-64.png"
                      alt=""
                      width={28}
                      height={28}
                      unoptimized
                      className="contact-chip-icon"
                    />
                  </span>
                  <span className="contact-chip-text">{chipText}</span>
                </a>
              </FadeIn>
            )}
          </div>

          <div className="contact-right">
            {trimmedEyebrow.length > 0 && (
              <FadeIn y={12} delay={rightBaseDelay}>
                <BracketLabel text={trimmedEyebrow} className="contact-bracket-label" />
              </FadeIn>
            )}

            {trimmedSentence.length > 0 && (
              <FadeIn y={12} delay={rightBaseDelay + (trimmedEyebrow ? 0.08 : 0)}>
                <p className="contact-intro">{trimmedSentence}</p>
              </FadeIn>
            )}

            <FadeIn
              y={12}
              delay={rightBaseDelay + (trimmedEyebrow ? 0.08 : 0) + (trimmedSentence ? 0.08 : 0)}
            >
              <div className="contact-actions">
                <PricingButton
                  as="a"
                  href="#contact"
                  variant="dark-outline"
                  arrowDirection="diagonal"
                  label="Start a Project"
                  className="contact-action-btn"
                  testId="contact-start-project-btn"
                  onPointerEnter={preloadStartProjectDialog}
                  onFocus={preloadStartProjectDialog}
                  onClick={handleStartProjectClick}
                />

                {trimmedEmail.length > 0 && (
                  <PricingButton
                    as="a"
                    href={`mailto:${trimmedEmail}`}
                    variant="dark-outline"
                    arrowDirection="diagonal"
                    label="Email us"
                    className="contact-action-btn"
                    testId="contact-email-us-btn"
                  />
                )}
              </div>
            </FadeIn>
          </div>
        </div>
      </div>
    </section>
  )
}
