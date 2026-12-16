import Image from 'next/image'
import Link from 'next/link'
import BracketLabel from './BracketLabel'
import CornerBrackets from './CornerBrackets'
import NavbarMenu from './NavbarMenu'
import NavThemeObserver from './NavThemeObserver'
import StartProjectHost from './StartProjectHost'
import StartProjectTrigger from './StartProjectTrigger'
import {
  buildSectionNavLinks,
  DEFAULT_VISIBLE_SECTIONS,
  filterOverlaySocialLinks,
  type NavTheme,
  type VisibleSections,
} from '@/lib/navigation/site-nav'
import type { SocialLinks } from '@/db/schema'

export type { VisibleSections } from '@/lib/navigation/site-nav'

export interface NavbarProps {
  companyName?: string
  tagline?: string
  contactEmail?: string
  socialLinks?: SocialLinks
  visibleSections?: VisibleSections
  serviceTitles?: string[]
  basePath?: '' | '/'
  initialTheme?: NavTheme
}

const HEADER_ID = 'site-header'

/**
 * Transparent fixed navigation header Server Component.
 * Keeps the penguin/wordmark logo untouched on the far left, shows `[ BUILD. SCALE. GROW. ]`
 * beside it on desktop (`>= 1024px`), and houses only the Start a Project link and MENU trigger
 * wrapped in CornerBrackets on the right.
 */
export default function Navbar({
  companyName = 'Stim Solutions',
  tagline = 'Build. Scale. Grow.',
  contactEmail,
  socialLinks,
  visibleSections = DEFAULT_VISIBLE_SECTIONS,
  serviceTitles = [],
  basePath = '',
  initialTheme = 'dark',
}: NavbarProps) {
  const navLinks = buildSectionNavLinks(visibleSections, basePath)
  const overlaySocials = filterOverlaySocialLinks(socialLinks)

  return (
    <>
      <header id={HEADER_ID} className="nav-header" data-theme={initialTheme}>
        <div className="nav-inner">
          <div className="nav-left">
            <Link
              href="/"
              aria-label={`${companyName} home`}
              className="brand-pill-nav"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 8,
                flexShrink: 0,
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
                className="nav-wordmark nav-wordmark--light"
                style={{
                  height: 14,
                  width: 'auto',
                  maxWidth: 'clamp(112px, 34vw, 154px)',
                  objectFit: 'contain',
                }}
              />
              <Image
                src="/brand/generated/wordmark.png"
                alt=""
                aria-hidden="true"
                width={440}
                height={40}
                loading="eager"
                unoptimized
                className="nav-wordmark nav-wordmark--navy"
                style={{
                  height: 14,
                  width: 'auto',
                  maxWidth: 'clamp(112px, 34vw, 154px)',
                  objectFit: 'contain',
                }}
              />
            </Link>

            <BracketLabel
              as="span"
              text={tagline.toUpperCase()}
              className="nav-tagline"
              ariaHidden
            />
          </div>

          <div className="nav-actions">
            <CornerBrackets>
              <StartProjectTrigger
                href={`${basePath}#contact`}
                className="nav-start-btn"
                ariaLabel="Start a Project"
              >
                <span>Start</span>
                <span className="nav-start-rest">{'\u00A0'}a Project</span>
              </StartProjectTrigger>
            </CornerBrackets>

            <NavbarMenu
              headerId={HEADER_ID}
              links={navLinks}
              socialLinks={overlaySocials}
              contactEmail={contactEmail}
              basePath={basePath}
            />
          </div>
        </div>
      </header>

      <NavThemeObserver headerId={HEADER_ID} defaultTheme={initialTheme} />
      <StartProjectHost serviceTitles={serviceTitles} tagline={tagline} />
    </>
  )
}
