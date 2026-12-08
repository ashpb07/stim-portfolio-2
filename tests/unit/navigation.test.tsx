import { describe, expect, it } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import Navbar from '@/components/public/Navbar'
import {
  buildSectionNavLinks,
  filterOverlaySocialLinks,
  HOME_SECTION_SEQUENCE,
  resolveActiveNavTheme,
} from '@/lib/navigation/site-nav'

describe('Navigation architecture, theme resolution & overlay menu', () => {
  it('derives menu links cleanly from single HOME_SECTION_SEQUENCE order', () => {
    const visibleAll = {
      about: true,
      process: true,
      services: true,
      products: true,
      projects: true,
      pricing: true,
      team: true,
      testimonials: true,
      contact: true,
    }
    const links = buildSectionNavLinks(visibleAll)
    expect(links.map((l) => l.href)).toEqual(HOME_SECTION_SEQUENCE.map((s) => s.hash))
    expect(links.map((l) => l.href)).toEqual([
      '#about',
      '#process',
      '#services',
      '#products',
      '#projects',
      '#pricing',
      '#team',
      '#testimonials',
      '#contact',
    ])

    const secondaryLinks = buildSectionNavLinks({ about: true, services: true, contact: true }, '/')
    expect(secondaryLinks.map((l) => l.href)).toEqual(['/#about', '/#services', '/#contact'])
  })

  it('filters social links strictly to non-empty http(s) URLs', () => {
    expect(
      filterOverlaySocialLinks({
        x: 'https://x.com/stim',
        linkedin: '   ',
        behance: 'javascript:alert(1)',
        github: 'https://github.com/stim',
      })
    ).toEqual([
      { key: 'x', label: 'X', href: 'https://x.com/stim' },
      { key: 'github', label: 'GitHub', href: 'https://github.com/stim' },
    ])
  })

  it('resolves active nav theme from intersecting sections and nearest fallback', () => {
    expect(
      resolveActiveNavTheme([
        { theme: 'dark', intersecting: false, top: -900, bottom: -10 },
        { theme: 'light', intersecting: true, top: -10, bottom: 800 },
        { theme: 'dark', intersecting: false, top: 800, bottom: 1600 },
      ])
    ).toBe('light')

    // Overlapping boundary chooses last intersecting section in DOM order
    expect(
      resolveActiveNavTheme([
        { theme: 'dark', intersecting: true, top: -800, bottom: 48 },
        { theme: 'light', intersecting: true, top: 48, bottom: 900 },
      ])
    ).toBe('light')

    // Fallback when scrolled between targets picks nearest section above probeY
    expect(
      resolveActiveNavTheme(
        [
          { theme: 'dark', intersecting: false, top: -1200, bottom: -600 },
          { theme: 'light', intersecting: false, top: -500, bottom: 300 },
          { theme: 'dark', intersecting: false, top: 400, bottom: 1200 },
        ],
        48,
        'dark'
      )
    ).toBe('light')

    expect(resolveActiveNavTheme([], 48, 'dark')).toBe('dark')
  })

  it('renders transparent bar controls without inline section links and toggles dialog menu with Escape', () => {
    render(
      <Navbar
        companyName="Stim Solutions"
        tagline="Build. Scale. Grow."
        contactEmail="hello@stimsolutions.com"
        socialLinks={{ github: 'https://github.com/stimsolutions' }}
        visibleSections={{
          about: true,
          process: true,
          services: true,
          products: true,
          projects: true,
          contact: true,
        }}
        initialTheme="dark"
      />
    )

    const header = document.getElementById('site-header')
    expect(header).toHaveAttribute('data-theme', 'dark')
    expect(screen.getByAltText('Stim Solutions')).toHaveAttribute(
      'src',
      '/brand/generated/wordmark-light.png'
    )
    expect(header?.querySelectorAll('img')).toHaveLength(3)
    expect(header?.querySelector('img.nav-wordmark--navy')).toHaveAttribute(
      'src',
      '/brand/generated/wordmark.png'
    )
    const navTagline = header?.querySelector('.nav-tagline')
    expect(navTagline).toBeInTheDocument()
    expect(navTagline).toHaveAttribute('aria-hidden', 'true')
    expect(navTagline?.textContent?.replace(/\s+/g, ' ').trim()).toBe('[ BUILD. SCALE. GROW. ]')

    // No inline navigation links in the header itself
    expect(header?.querySelector('nav')).toBeNull()
    expect(screen.getByRole('link', { name: 'Start a Project' })).toHaveAttribute(
      'href',
      '#contact'
    )

    const menuBtn = screen.getByRole('button', { name: /open navigation menu/i })
    expect(menuBtn).toHaveAttribute('aria-expanded', 'false')
    expect(menuBtn).toHaveAttribute('aria-controls', 'site-nav-dialog')

    fireEvent.click(menuBtn)

    const dialog = screen.getByRole('dialog', { name: 'Site navigation' })
    expect(dialog).toHaveAttribute('aria-modal', 'true')
    expect(dialog).toHaveAttribute('data-open', 'true')
    expect(screen.getByRole('link', { name: 'Process' })).toHaveAttribute('href', '#process')
    expect(screen.getByRole('link', { name: 'Services' })).toHaveAttribute('href', '#services')
    expect(screen.getByRole('link', { name: 'hello@stimsolutions.com' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'GitHub' })).toHaveAttribute(
      'href',
      'https://github.com/stimsolutions'
    )

    fireEvent.keyDown(window, { key: 'Escape' })
    expect(dialog).toHaveAttribute('data-open', 'false')
  })
})
