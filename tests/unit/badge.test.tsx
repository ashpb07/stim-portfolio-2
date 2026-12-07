import { afterEach, describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import Badge, { splitBadgeSegments } from '@/components/public/Badge'

afterEach(() => {
  vi.restoreAllMocks()
})

describe('Hero Badge component', () => {
  it('renders one readable string without literal separator characters and marks decor aria-hidden', () => {
    const { container } = render(<Badge text="Tech · Creative · Agency" />)

    expect(splitBadgeSegments('Tech · Creative · Agency')).toEqual(['Tech', 'Creative', 'Agency'])

    const badge = container.querySelector('.hero-badge')
    expect(badge).toBeInTheDocument()
    expect(badge).toHaveClass('hero-badge--animated')

    // Single clean text string without middot symbol in DOM text content
    expect(badge?.textContent?.replace(/\s+/g, ' ').trim()).toBe('Tech Creative Agency')
    expect(badge?.textContent).not.toContain('·')
    expect(screen.getByText(/Tech/i).closest('.hero-badge-words')).toBeInTheDocument()

    const dot = container.querySelector('.hero-badge-dot')
    expect(dot).toHaveAttribute('aria-hidden', 'true')

    const seps = container.querySelectorAll('.hero-badge-sep')
    expect(seps).toHaveLength(2)
    for (const sep of seps) {
      expect(sep).toHaveAttribute('aria-hidden', 'true')
    }
  })

  it('omits animation class cleanly under prefers-reduced-motion', () => {
    const origMatchMedia = window.matchMedia
    window.matchMedia = vi.fn().mockImplementation((query: string) => ({
      matches: query.includes('prefers-reduced-motion: reduce'),
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    }))

    try {
      const { container } = render(<Badge text="Tech · Creative · Agency" />)
      const badge = container.querySelector('.hero-badge')
      expect(badge).toBeInTheDocument()
      expect(badge).not.toHaveClass('hero-badge--animated')
    } finally {
      window.matchMedia = origMatchMedia
    }
  })
})
