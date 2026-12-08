import { describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import BracketLabel, { splitBracketLabelSegments } from '@/components/public/BracketLabel'
import Hero from '@/sections/Hero'

function getAccessibleText(el: Element): string {
  let out = ''
  for (const child of Array.from(el.childNodes)) {
    if (child.nodeType === Node.TEXT_NODE) {
      out += child.nodeValue ?? ''
    } else if (child.nodeType === Node.ELEMENT_NODE) {
      const childEl = child as Element
      if (childEl.getAttribute('aria-hidden') === 'true') continue
      out += getAccessibleText(childEl)
    }
  }
  return out.replace(/\s+/g, ' ').trim()
}

describe('BracketLabel component and Hero integration', () => {
  it('renders decorative aria-hidden brackets and middle-dot separators with one readable text string', () => {
    const { container } = render(<BracketLabel text="Tech · Creative · Agency" />)

    expect(splitBracketLabelSegments('Tech · Creative · Agency')).toEqual([
      'Tech',
      'Creative',
      'Agency',
    ])

    const label = container.querySelector('p.bracket-label')
    expect(label).toBeInTheDocument()
    expect(label?.textContent?.replace(/\s+/g, ' ').trim()).toBe('[ Tech · Creative · Agency ]')
    expect(getAccessibleText(label!)).toBe('Tech Creative Agency')

    const brackets = container.querySelectorAll('.bracket-label-bracket')
    expect(brackets).toHaveLength(2)
    for (const b of brackets) {
      expect(b).toHaveAttribute('aria-hidden', 'true')
    }

    const seps = container.querySelectorAll('.bracket-label-sep')
    expect(seps).toHaveLength(2)
    for (const s of seps) {
      expect(s).toHaveAttribute('aria-hidden', 'true')
      expect(s.textContent).toBe('·')
    }

    expect(container.querySelector('.hero-badge')).toBeNull()
  })

  it('supports span rendering with ariaHidden for Navbar tagline parity', () => {
    const { container } = render(
      <BracketLabel as="span" text="Build. Scale. Grow." className="nav-tagline" ariaHidden />
    )
    const span = container.querySelector('span.bracket-label.nav-tagline')
    expect(span).toBeInTheDocument()
    expect(span).toHaveAttribute('aria-hidden', 'true')
    expect(span?.textContent?.replace(/\s+/g, ' ').trim()).toBe('[ Build. Scale. Grow. ]')
  })

  it('renders BracketLabel inside Hero without the removed pill badge or subheadline paragraph', () => {
    const { container } = render(
      <Hero
        eyebrow="Tech · Creative · Agency"
        headline={'Where Tech\nMeets Creativity'}
        stats={[]}
        visibleSections={{
          about: true,
          process: true,
          services: true,
          products: false,
          projects: true,
          contact: true,
        }}
      />
    )

    const hero = container.querySelector('#hero')
    expect(hero).toBeInTheDocument()
    expect(hero?.querySelector('.hero-badge')).toBeNull()
    expect(hero?.querySelector('.hero-tagline-text')).toBeNull()
    expect(screen.queryByText(/We craft exceptional digital experiences/i)).toBeNull()

    const heroLabel = hero?.querySelector('p.bracket-label.hero-bracket-label')
    expect(heroLabel).toBeInTheDocument()
    expect(getAccessibleText(heroLabel!)).toBe('Tech Creative Agency')
    expect(heroLabel?.textContent?.replace(/\s+/g, ' ').trim()).toBe('[ Tech · Creative · Agency ]')
  })
})
