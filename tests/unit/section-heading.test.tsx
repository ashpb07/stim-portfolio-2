import { describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import SectionHeading, { SECTION_HEADING_TOKENS } from '@/components/public/SectionHeading'

describe('SectionHeading shared typography component', () => {
  it('exposes Services reference tokens and renders eyebrow, heading, and subtitle cleanly', () => {
    expect(SECTION_HEADING_TOKENS.titleFontSize).toBe('clamp(3.5rem, 10vw, 120px)')
    expect(SECTION_HEADING_TOKENS.titleFontWeight).toBe(800)
    expect(SECTION_HEADING_TOKENS.titleLineHeight).toBe(0.92)
    expect(SECTION_HEADING_TOKENS.titleLetterSpacing).toBe('-0.04em')
    expect(SECTION_HEADING_TOKENS.titleTextTransform).toBe('uppercase')
    expect(SECTION_HEADING_TOKENS.eyebrowFontSize).toBe('11px')
    expect(SECTION_HEADING_TOKENS.eyebrowLetterSpacing).toBe('0.12em')

    const { container, rerender } = render(
      <SectionHeading id="services-heading" eyebrow="What We Do" title="Services" tone="light" />
    )

    const root = container.firstElementChild as HTMLElement
    expect(root).toHaveClass('section-heading', 'section-heading--light', 'section-heading--left')

    const eyebrow = container.querySelector('.section-heading-eyebrow')
    expect(eyebrow).toHaveTextContent('What We Do')

    const h2 = screen.getByRole('heading', { level: 2, name: 'Services' })
    expect(h2).toHaveAttribute('id', 'services-heading')
    expect(h2).toHaveClass('display', 'section-heading-title')

    rerender(
      <SectionHeading
        id="process-heading"
        as="h3"
        eyebrow="Our Process"
        title="How the work gets done"
        subtitle="Weekly delivery rhythm."
        tone="dark"
        align="center"
      />
    )

    const updatedRoot = container.firstElementChild as HTMLElement
    expect(updatedRoot).toHaveClass(
      'section-heading',
      'section-heading--dark',
      'section-heading--center'
    )
    expect(screen.getByRole('heading', { level: 3, name: 'How the work gets done' })).toBeVisible()
    expect(container.querySelector('.section-heading-subtitle')).toHaveTextContent(
      'Weekly delivery rhythm.'
    )
  })
})
