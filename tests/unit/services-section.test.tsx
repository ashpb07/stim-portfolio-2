import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, fireEvent, render, screen } from '@testing-library/react'
import Services from '@/sections/Services'
import { serviceInputSchema } from '@/lib/validation/cms'
import type { PublicService } from '@/lib/services/public-content'

function setViewportAndMedia({
  hoverNone = false,
  width = 1440,
  reducedMotion = false,
}: {
  hoverNone?: boolean
  width?: number
  reducedMotion?: boolean
} = {}) {
  Object.defineProperty(window, 'innerWidth', {
    configurable: true,
    writable: true,
    value: width,
  })
  Object.defineProperty(window, 'matchMedia', {
    configurable: true,
    writable: true,
    value: vi.fn((query: string) => {
      const matches =
        query === '(hover: none)'
          ? hoverNone
          : query === '(max-width: 767px)'
            ? width < 768
            : query === '(prefers-reduced-motion: reduce)'
              ? reducedMotion
              : false
      return {
        matches,
        media: query,
        onchange: null,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        addListener: vi.fn(),
        removeListener: vi.fn(),
        dispatchEvent: vi.fn(),
      }
    }),
  })
}

const SAMPLE_SERVICES: PublicService[] = [
  {
    id: 'srv-1',
    slug: 'web-design-development',
    numberLabel: '01',
    name: 'Web Design & Development',
    description: 'Fast modern conversion-focused products.',
    tags: ['Next.js', 'TypeScript', 'Tailwind CSS'],
    previewMedia: [
      {
        id: 'sm-1',
        asset: {
          id: 'm-1',
          url: 'https://res.cloudinary.com/demo/image/upload/v1/stim-portfolio/web-1.png',
          resourceType: 'image',
          altText: 'Web design storefront preview',
          posterUrl: null,
          captionsUrl: null,
          width: 1200,
          height: 800,
        },
      },
      {
        id: 'sm-2',
        asset: {
          id: 'm-2',
          url: 'https://res.cloudinary.com/demo/image/upload/v1/stim-portfolio/web-2.png',
          resourceType: 'image',
          altText: 'SaaS analytics dashboard preview',
          posterUrl: null,
          captionsUrl: null,
          width: 1200,
          height: 800,
        },
      },
    ],
  },
  {
    id: 'srv-2',
    slug: 'ai-automation',
    numberLabel: '02',
    name: 'AI & Automation',
    description: 'Intelligent workflows built for reliability.',
    tags: [],
    previewMedia: [],
  },
]

describe('Services interactive band & schema validation', () => {
  const originalMatchMedia = window.matchMedia
  const originalInnerWidth = window.innerWidth

  beforeEach(() => {
    setViewportAndMedia({ hoverNone: false, width: 1440, reducedMotion: false })
  })

  afterEach(() => {
    vi.useRealTimers()
    Object.defineProperty(window, 'matchMedia', {
      configurable: true,
      writable: true,
      value: originalMatchMedia,
    })
    Object.defineProperty(window, 'innerWidth', {
      configurable: true,
      writable: true,
      value: originalInnerWidth,
    })
  })

  it('starts compact with no preloaded preview images and keeps tags readable in DOM', () => {
    const { container } = render(<Services items={SAMPLE_SERVICES} />)

    const buttons = screen.getAllByRole('button')
    expect(buttons).toHaveLength(2)
    expect(buttons[0]).toHaveAttribute('aria-expanded', 'false')
    expect(buttons[1]).toHaveAttribute('aria-expanded', 'false')

    // No preview images mounted/preloaded before first hover or focus
    expect(container.querySelectorAll('img')).toHaveLength(0)

    // Tags remain plain text readable by screen readers even while visually inactive
    expect(screen.getByText('Next.js')).toBeInTheDocument()
    expect(screen.getByText('TypeScript')).toBeInTheDocument()
  })

  it('expands on desktop hover, loads transformed lazy thumbnails, switches rows, and collapses on leave', () => {
    const { container } = render(<Services items={SAMPLE_SERVICES} />)
    const row1 = container.querySelector('[data-service-slug="web-design-development"]')!
    const row2 = container.querySelector('[data-service-slug="ai-automation"]')!
    const btn1 = screen.getByRole('button', { name: /web design & development/i })
    const btn2 = screen.getByRole('button', { name: /ai & automation/i })

    fireEvent.mouseEnter(row1)
    expect(btn1).toHaveAttribute('aria-expanded', 'true')
    expect(row1).toHaveAttribute('data-expanded', 'true')
    expect(btn2).toHaveAttribute('aria-expanded', 'false')

    const imgs = container.querySelectorAll('img')
    expect(imgs).toHaveLength(2)
    expect(imgs[0]).toHaveAttribute('width', '110')
    expect(imgs[0]).toHaveAttribute('height', '75')
    expect(imgs[0]).toHaveAttribute('loading', 'lazy')
    expect(imgs[0]?.getAttribute('src')).toContain('f_auto,q_auto,w_240,h_164,c_fill')
    expect(imgs[0]).toHaveAttribute('alt', 'Web design storefront preview')

    // Moving cursor to row 2 collapses row 1 cleanly without tags/thumbnail rendered inside row 2
    fireEvent.mouseEnter(row2)
    expect(btn1).toHaveAttribute('aria-expanded', 'false')
    expect(btn2).toHaveAttribute('aria-expanded', 'true')
    expect(row2.querySelectorAll('img')).toHaveLength(0)
    expect(row2.querySelector('.service-tags')).toBeNull()

    // Leaving the list collapses everything
    const list = container.querySelector('.services-list')!
    fireEvent.mouseLeave(list)
    expect(btn1).toHaveAttribute('aria-expanded', 'false')
    expect(btn2).toHaveAttribute('aria-expanded', 'false')
  })

  it('expands on keyboard focus and collapses on blur', () => {
    render(<Services items={SAMPLE_SERVICES} />)
    const btn1 = screen.getByRole('button', { name: /web design & development/i })

    fireEvent.focus(btn1)
    expect(btn1).toHaveAttribute('aria-expanded', 'true')

    fireEvent.blur(btn1)
    expect(btn1).toHaveAttribute('aria-expanded', 'false')
  })

  it('cycles multi-image previews every 1.2s while hovered and skips cycling for reduced motion', () => {
    vi.useFakeTimers()
    const { container, unmount } = render(<Services items={SAMPLE_SERVICES} />)
    const row1 = container.querySelector('[data-service-slug="web-design-development"]')!

    fireEvent.mouseEnter(row1)
    let imgs = container.querySelectorAll('img')
    expect(imgs[0]).toHaveClass('is-active')
    expect(imgs[1]).not.toHaveClass('is-active')

    act(() => {
      vi.advanceTimersByTime(1250)
    })
    imgs = container.querySelectorAll('img')
    expect(imgs[0]).not.toHaveClass('is-active')
    expect(imgs[1]).toHaveClass('is-active')
    unmount()

    // Now test prefers-reduced-motion: reduce stops cycling
    setViewportAndMedia({ hoverNone: false, width: 1440, reducedMotion: true })
    const reduced = render(<Services items={SAMPLE_SERVICES} />)
    const reducedRow1 = reduced.container.querySelector(
      '[data-service-slug="web-design-development"]'
    )!
    fireEvent.mouseEnter(reducedRow1)
    act(() => {
      vi.advanceTimersByTime(2600)
    })
    const reducedImgs = reduced.container.querySelectorAll('img')
    expect(reducedImgs[0]).toHaveClass('is-active')
    expect(reducedImgs[1]).not.toHaveClass('is-active')
  })

  it('uses tap accordion mode with one row open at a time on mobile/touch', () => {
    setViewportAndMedia({ hoverNone: true, width: 360, reducedMotion: false })
    const { container } = render(<Services items={SAMPLE_SERVICES} />)
    const row1 = container.querySelector('[data-service-slug="web-design-development"]')!
    const btn1 = screen.getByRole('button', { name: /web design & development/i })
    const btn2 = screen.getByRole('button', { name: /ai & automation/i })

    // Hover does not expand in touch/accordion mode
    fireEvent.mouseEnter(row1)
    expect(btn1).toHaveAttribute('aria-expanded', 'false')

    // Tap opens row 1
    fireEvent.click(btn1)
    expect(btn1).toHaveAttribute('aria-expanded', 'true')
    expect(btn2).toHaveAttribute('aria-expanded', 'false')

    // Tapping row 2 opens row 2 and closes row 1
    fireEvent.click(btn2)
    expect(btn1).toHaveAttribute('aria-expanded', 'false')
    expect(btn2).toHaveAttribute('aria-expanded', 'true')

    // Tapping open row 2 again closes it
    fireEvent.click(btn2)
    expect(btn2).toHaveAttribute('aria-expanded', 'false')
  })

  it('marks thumbnail container aria-hidden when all preview alt text is empty', () => {
    const emptyAltService: PublicService = {
      ...SAMPLE_SERVICES[0]!,
      previewMedia: [
        {
          id: 'sm-no-alt',
          asset: {
            ...SAMPLE_SERVICES[0]!.previewMedia[0]!.asset,
            altText: '',
          },
        },
      ],
    }
    const { container } = render(<Services items={[emptyAltService]} />)
    const row = container.querySelector('[data-service-slug="web-design-development"]')!
    fireEvent.mouseEnter(row)
    const thumbWrap = row.querySelector('.service-thumb-collapse')
    expect(thumbWrap).toHaveAttribute('aria-hidden', 'true')
  })

  it('validates service tags and duplicate media rules in serviceInputSchema', () => {
    const valid = serviceInputSchema.safeParse({
      slug: 'web-dev',
      numberLabel: '01',
      name: 'Web Dev',
      description: 'Building fast web applications.',
      tags: ['Next.js', 'React'],
      previewMedia: [{ mediaId: '11111111-1111-4111-8111-111111111111', altText: 'Preview' }],
      status: 'published',
    })
    expect(valid.success).toBe(true)

    const dupTag = serviceInputSchema.safeParse({
      slug: 'web-dev',
      numberLabel: '01',
      name: 'Web Dev',
      description: 'Building fast web applications.',
      tags: ['Next.js', 'next.js'],
      previewMedia: [],
      status: 'published',
    })
    expect(dupTag.success).toBe(false)

    const htmlTag = serviceInputSchema.safeParse({
      slug: 'web-dev',
      numberLabel: '01',
      name: 'Web Dev',
      description: 'Building fast web applications.',
      tags: ['<script>'],
      previewMedia: [],
      status: 'published',
    })
    expect(htmlTag.success).toBe(false)

    const tooManyTags = serviceInputSchema.safeParse({
      slug: 'web-dev',
      numberLabel: '01',
      name: 'Web Dev',
      description: 'Building fast web applications.',
      tags: ['1', '2', '3', '4', '5', '6', '7', '8', '9'],
      previewMedia: [],
      status: 'published',
    })
    expect(tooManyTags.success).toBe(false)

    const dupMedia = serviceInputSchema.safeParse({
      slug: 'web-dev',
      numberLabel: '01',
      name: 'Web Dev',
      description: 'Building fast web applications.',
      tags: [],
      previewMedia: [
        { mediaId: '11111111-1111-4111-8111-111111111111', altText: 'A' },
        { mediaId: '11111111-1111-4111-8111-111111111111', altText: 'B' },
      ],
      status: 'published',
    })
    expect(dupMedia.success).toBe(false)
  })
})
