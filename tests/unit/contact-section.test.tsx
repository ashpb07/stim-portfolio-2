import { afterEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import Contact from '@/sections/Contact'

describe('Contact section redesign & behavior', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('renders dark theme, shared SectionHeading, BracketLabel, penguin mailto chip, and outlined diagonal submit button', () => {
    const { container } = render(
      <Contact formToken="1700000000000.abcdef" contactEmail="hello@stimsolutions.com" />
    )

    const section = container.querySelector('#contact')
    expect(section).toBeInTheDocument()
    expect(section).toHaveAttribute('data-nav-theme', 'dark')
    expect(section).toHaveAttribute('aria-labelledby', 'contact-heading')

    // Single h2 in shared SectionHeading typography
    const h2 = screen.getByRole('heading', { level: 2, name: 'Contact' })
    expect(h2).toHaveAttribute('id', 'contact-heading')
    expect(h2).toHaveClass('display', 'section-heading-title')
    expect(container.querySelectorAll('h2')).toHaveLength(1)

    // Contact chip with penguin icon and mailto link
    const chip = screen.getByTestId('contact-email-chip')
    expect(chip).toHaveAttribute('href', 'mailto:hello@stimsolutions.com')
    expect(chip).toHaveTextContent('hello@stimsolutions.com')
    const chipImg = chip.querySelector('img')
    expect(chipImg).toHaveAttribute('src', '/brand/generated/icon-64.png')

    // Right column BracketLabel, existing stored sentence, and no extra invented buttons
    const bracketLabel = container.querySelector('.contact-bracket-label')
    expect(bracketLabel).toBeInTheDocument()
    expect(bracketLabel?.textContent?.replace(/\s+/g, ' ').trim()).toBe("[ Let's Talk ]")
    expect(
      screen.getByText(
        "Have a project in mind? Tell us about it and we'll get back to you within 24 hours."
      )
    ).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /schedule/i })).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /schedule/i })).not.toBeInTheDocument()

    // Submit button uses shared PricingButton dark-outline diagonal arrow variant
    const submitBtn = screen.getByRole('button', { name: 'Send Message' })
    expect(submitBtn).toHaveClass('pricing-cta-btn', 'pricing-cta-btn--dark-outline')
    expect(submitBtn.querySelectorAll('.pricing-cta-arrow--out')).toHaveLength(1)
    expect(submitBtn.querySelectorAll('.pricing-cta-arrow--in')).toHaveLength(1)
  })

  it('hides the contact chip cleanly when contactEmail is empty or omitted', () => {
    const { rerender } = render(<Contact formToken="1700000000000.abcdef" />)
    expect(screen.queryByTestId('contact-email-chip')).not.toBeInTheDocument()

    rerender(<Contact formToken="1700000000000.abcdef" contactEmail="   " />)
    expect(screen.queryByTestId('contact-email-chip')).not.toBeInTheDocument()
  })

  it('shows polite validation errors without submitting when required inputs are invalid', () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch')
    render(<Contact formToken="1700000000000.abcdef" contactEmail="hello@stimsolutions.com" />)

    fireEvent.click(screen.getByRole('button', { name: 'Send Message' }))
    const alert = screen.getByRole('alert')
    expect(alert).toHaveAttribute('aria-live', 'polite')
    expect(alert).toHaveTextContent('Please enter your name (at least 2 characters).')
    expect(fetchSpy).not.toHaveBeenCalled()
  })

  it('submits valid enquiries via /api/contact, refreshes token, resets fields, and announces success', async () => {
    const fetchMock = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ ok: true, leadId: 'lead-123' }), {
          status: 201,
          headers: { 'Content-Type': 'application/json' },
        })
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ formToken: '1700000001000.nexttok' }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        })
      )

    render(<Contact formToken="1700000000000.abcdef" contactEmail="hello@stimsolutions.com" />)

    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Ada Lovelace' } })
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'ada@example.com' } })
    fireEvent.change(screen.getByLabelText('Project Type'), { target: { value: 'Web Design' } })
    fireEvent.change(screen.getByLabelText('Message'), {
      target: { value: 'We would love to build a high-contrast portfolio site.' },
    })

    fireEvent.click(screen.getByRole('button', { name: 'Send Message' }))

    await waitFor(() => {
      const status = screen.getByRole('status')
      expect(status).toHaveAttribute('aria-live', 'polite')
      expect(status).toHaveTextContent(
        'Thank you — your enquiry has been saved and our team has been notified.'
      )
    })

    expect(fetchMock).toHaveBeenCalledWith(
      '/api/contact',
      expect.objectContaining({
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
      })
    )
    expect(screen.getByLabelText('Name')).toHaveValue('')
    expect(screen.getByLabelText('Email')).toHaveValue('')
    expect(screen.getByLabelText('Project Type')).toHaveValue('')
    expect(screen.getByLabelText('Message')).toHaveValue('')
  })

  it('announces API error responses politely when submission fails', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(JSON.stringify({ error: 'Unable to save your enquiry right now.' }), {
        status: 500,
        headers: { 'Content-Type': 'application/json' },
      })
    )

    render(<Contact formToken="1700000000000.abcdef" contactEmail="hello@stimsolutions.com" />)

    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Ada Lovelace' } })
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'ada@example.com' } })
    fireEvent.change(screen.getByLabelText('Message'), {
      target: { value: 'Testing error handling on contact form submission.' },
    })

    fireEvent.click(screen.getByRole('button', { name: 'Send Message' }))

    await waitFor(() => {
      const alert = screen.getByRole('alert')
      expect(alert).toHaveAttribute('aria-live', 'polite')
      expect(alert).toHaveTextContent('Unable to save your enquiry right now.')
    })
  })
})
