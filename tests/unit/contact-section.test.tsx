import { afterEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import Contact, { splitContactHeadlineLines } from '@/sections/Contact'
import * as controller from '@/lib/start-project/controller'

describe('Contact section (#contact) reference layout & behavior', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('splits multi-word headlines onto two balanced lines at word boundaries and keeps single words on one line', () => {
    expect(splitContactHeadlineLines('Contact')).toEqual(['Contact'])
    expect(splitContactHeadlineLines('Brief us something.')).toEqual(['Brief us', 'something.'])
    expect(splitContactHeadlineLines('Get in touch today')).toEqual(['Get in', 'touch today'])
    expect(splitContactHeadlineLines('   ')).toEqual([])
  })

  it('renders dark theme, single h2, CSS theme tokens, penguin mailto chip, BracketLabel, sentence, two diagonal buttons, and no inline form', () => {
    const { container } = render(<Contact contactEmail="hello@stimsolutions.com" />)

    const section = container.querySelector('#contact') as HTMLElement | null
    expect(section).toBeInTheDocument()
    expect(section).toHaveAttribute('data-nav-theme', 'dark')
    expect(section).toHaveAttribute('aria-labelledby', 'contact-heading')
    expect(section?.style.getPropertyValue('--contact-bg')).toBe('var(--dark)')
    expect(section?.style.getPropertyValue('--contact-fg')).toBe('var(--text-d1)')
    expect(section?.style.getPropertyValue('--contact-chip-bg')).toBe('var(--black)')

    // Single h2 in shared SectionHeading typography
    const h2 = screen.getByRole('heading', { level: 2, name: 'Contact' })
    expect(h2).toHaveAttribute('id', 'contact-heading')
    expect(h2).toHaveClass('display', 'section-heading-title')
    expect(container.querySelectorAll('h2')).toHaveLength(1)

    // No inline form, inputs, or textareas
    expect(section?.querySelectorAll('form')).toHaveLength(0)
    expect(section?.querySelectorAll('input, textarea')).toHaveLength(0)

    // Contact chip with unmodified penguin icon and mailto link
    const chip = screen.getByTestId('contact-email-chip')
    expect(chip).toHaveAttribute('href', 'mailto:hello@stimsolutions.com')
    expect(chip).toHaveTextContent('hello@stimsolutions.com')
    const chipImg = chip.querySelector('img')
    expect(chipImg).toHaveAttribute('src', '/brand/generated/icon-64.png')

    // Right column BracketLabel & stored sentence
    const bracketLabel = container.querySelector('.contact-bracket-label')
    expect(bracketLabel).toBeInTheDocument()
    expect(bracketLabel?.textContent?.replace(/\s+/g, ' ').trim()).toBe("[ Let's Talk ]")
    expect(
      screen.getByText(
        "Have a project in mind? Tell us about it and we'll get back to you within 24 hours."
      )
    ).toBeInTheDocument()

    // Two outlined diagonal-arrow buttons reusing PricingButton
    const startBtn = screen.getByTestId('contact-start-project-btn')
    expect(startBtn).toHaveAttribute('href', '#contact')
    expect(startBtn).toHaveClass(
      'pricing-cta-btn',
      'pricing-cta-btn--dark-outline',
      'contact-action-btn'
    )
    expect(startBtn.querySelectorAll('.pricing-cta-arrow--out')).toHaveLength(1)
    expect(startBtn.querySelectorAll('.pricing-cta-arrow--in')).toHaveLength(1)

    const emailBtn = screen.getByTestId('contact-email-us-btn')
    expect(emailBtn).toHaveAttribute('href', 'mailto:hello@stimsolutions.com')
    expect(emailBtn).toHaveTextContent('Email us')
    expect(emailBtn).toHaveClass(
      'pricing-cta-btn',
      'pricing-cta-btn--dark-outline',
      'contact-action-btn'
    )
    expect(screen.queryByRole('button', { name: /schedule/i })).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /schedule/i })).not.toBeInTheDocument()
  })

  it('prefers contactPhone tel link over contactEmail in the chip when phone is set', () => {
    render(<Contact contactPhone="+1 555 010 9999" contactEmail="hello@stimsolutions.com" />)
    const chip = screen.getByTestId('contact-phone-chip')
    expect(chip).toHaveAttribute('href', 'tel:+15550109999')
    expect(chip).toHaveTextContent('+1 555 010 9999')
  })

  it('hides the contact chip, Email us button, and empty copy elements cleanly with no gap', () => {
    const { container, rerender } = render(
      <Contact contactEmail="" heading="" eyebrow="" sentence="" />
    )
    expect(screen.queryByTestId('contact-email-chip')).not.toBeInTheDocument()
    expect(screen.queryByTestId('contact-phone-chip')).not.toBeInTheDocument()
    expect(screen.queryByTestId('contact-email-us-btn')).not.toBeInTheDocument()
    expect(container.querySelector('#contact-heading')).not.toBeInTheDocument()
    expect(container.querySelector('.contact-bracket-label')).not.toBeInTheDocument()
    expect(container.querySelector('.contact-intro')).not.toBeInTheDocument()
    expect(screen.getByTestId('contact-start-project-btn')).toBeInTheDocument()

    rerender(<Contact contactEmail="   " />)
    expect(screen.queryByTestId('contact-email-chip')).not.toBeInTheDocument()
    expect(screen.queryByTestId('contact-email-us-btn')).not.toBeInTheDocument()
  })

  it('opens and preloads StartProjectDialog when clicking/hovering Start a Project button', () => {
    const openSpy = vi.spyOn(controller, 'openStartProjectDialog').mockImplementation(() => {})
    const preloadSpy = vi
      .spyOn(controller, 'preloadStartProjectDialog')
      .mockImplementation(() => {})

    render(<Contact contactEmail="hello@stimsolutions.com" />)

    const startBtn = screen.getByTestId('contact-start-project-btn')
    fireEvent.pointerEnter(startBtn)
    expect(preloadSpy).toHaveBeenCalledTimes(1)

    fireEvent.click(startBtn)
    expect(openSpy).toHaveBeenCalledTimes(1)
    expect(openSpy).toHaveBeenCalledWith(startBtn)
  })
})
