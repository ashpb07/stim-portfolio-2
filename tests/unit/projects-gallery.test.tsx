import { describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import Projects from '@/sections/Projects'
import {
  PROJECTS_CARD_DIMENSIONS,
  PROJECTS_CARD_POLYGON_VARIANTS,
  PROJECTS_CARD_SURFACES,
  PROJECTS_CLOSING_GHOST_ALPHA,
  PROJECTS_CLOSING_GHOST_COLOR,
  PROJECTS_CLOSING_PARALLAX_END_VH,
  PROJECTS_CLOSING_PARALLAX_START_VH,
  PROJECTS_MIN_PINNED_COUNT,
  PROJECTS_ZIGZAG_OFFSET_DESKTOP_PX,
  PROJECTS_ZIGZAG_OFFSET_MOBILE_PX,
  computeCardFocusScrollY,
  computeClosingGhostTranslateY,
  computeClosingMarginTopPx,
  computeMaxTranslateX,
  computeTrackScrollSpec,
  computeTrackTranslateX,
  contrastRatio,
  getCardPolygon,
  getCardSurface,
  shouldPinProjectsGallery,
} from '@/lib/projects/gallery-motion'
import { resolveDevPreviewProjects } from '@/lib/projects/dev-preview'
import type { PublicProject } from '@/lib/services/public-content'

function makeProject(index: number, withImage = true): PublicProject {
  const num = String(index + 1).padStart(2, '0')
  return {
    id: `proj-${index}`,
    slug: `project-${num}`,
    numberLabel: num,
    category: 'Digital Product',
    title: `Project ${num} Experience`,
    summary: `Summary for project ${num}`,
    description: `Description for project ${num}`,
    clientName: null,
    projectUrl: null,
    deliverables: [],
    featured: true,
    status: 'published',
    media: withImage
      ? [
          {
            id: `pm-${index}`,
            slot: 'c2',
            asset: {
              id: `m-${index}`,
              url: `https://res.cloudinary.com/demo/image/upload/v1700000000/stim-portfolio/p-${num}.jpg`,
              resourceType: 'image',
              altText: `Project ${num} cover`,
              posterUrl: null,
              captionsUrl: null,
              width: 1200,
              height: 900,
            },
          },
        ]
      : [],
  }
}

describe('Projects horizontal gallery helpers and component', () => {
  it('hides the entire section and heading block when 0 projects exist', () => {
    const { container } = render(<Projects items={[]} />)
    expect(container.firstChild).toBeNull()
    expect(container.querySelector('#projects')).toBeNull()
  })

  it('enforces the 5-project threshold between static row and pinned horizontal scroll', () => {
    expect(PROJECTS_MIN_PINNED_COUNT).toBe(5)
    expect(shouldPinProjectsGallery(0, false)).toBe(false)
    expect(shouldPinProjectsGallery(4, false)).toBe(false)
    expect(shouldPinProjectsGallery(5, false)).toBe(true)
    expect(shouldPinProjectsGallery(8, true)).toBe(false)

    const fourProjects = Array.from({ length: 4 }, (_, i) => makeProject(i))
    const { container, rerender } = render(<Projects items={fourProjects} />)
    expect(container.querySelector('#projects')).toHaveAttribute('data-projects-mode', 'static')
    expect(container.querySelector('.projects-sticky-stage')).toBeNull()

    const fiveProjects = Array.from({ length: 5 }, (_, i) => makeProject(i))
    rerender(<Projects items={fiveProjects} />)
    expect(container.querySelector('#projects')).toHaveAttribute('data-projects-mode', 'pinned')
    expect(container.querySelector('.projects-sticky-stage')).not.toBeNull()
  })

  it('maps scroll progress linearly to translateX from start through middle to end with end-hold', () => {
    const spec = computeTrackScrollSpec({
      trackWidth: 3440,
      viewportWidth: 1440,
      viewportHeight: 900,
      ratio: 1.0,
      endHoldVh: 0.16,
    })

    expect(computeMaxTranslateX(3440, 1440)).toBe(2000)
    expect(spec.maxTranslateX).toBe(2000)
    expect(spec.holdPx).toBe(144)
    expect(spec.scrollDistancePx).toBe(2144)

    expect(computeTrackTranslateX(0, spec.maxTranslateX, spec.holdFraction)).toBe(0)

    const activeBudget = 1 - spec.holdFraction
    expect(
      computeTrackTranslateX(activeBudget * 0.5, spec.maxTranslateX, spec.holdFraction)
    ).toBeCloseTo(-1000, 3)

    expect(computeTrackTranslateX(activeBudget, spec.maxTranslateX, spec.holdFraction)).toBeCloseTo(
      -2000,
      3
    )
    expect(computeTrackTranslateX(1, spec.maxTranslateX, spec.holdFraction)).toBeCloseTo(-2000, 3)

    // Focus scroll calculation centers an off-screen card
    const focusY = computeCardFocusScrollY({
      cardLeft: 2000,
      cardWidth: 460,
      viewportWidth: 1440,
      maxTranslateX: spec.maxTranslateX,
      pinStartY: 1200,
      scrollDistancePx: spec.scrollDistancePx,
      holdFraction: spec.holdFraction,
    })
    expect(focusY).toBeGreaterThan(1200)
    expect(focusY).toBeLessThanOrEqual(1200 + spec.scrollDistancePx)
  })

  it('provides three distinct traced polygon variants alternating across cards', () => {
    expect(PROJECTS_CARD_POLYGON_VARIANTS).toHaveLength(3)
    const unique = new Set(PROJECTS_CARD_POLYGON_VARIANTS)
    expect(unique.size).toBe(3)
    PROJECTS_CARD_POLYGON_VARIANTS.forEach((poly) => {
      expect(poly).toMatch(/^polygon\(.+\)$/)
    })

    expect(getCardPolygon(0)).toBe(PROJECTS_CARD_POLYGON_VARIANTS[0])
    expect(getCardPolygon(1)).toBe(PROJECTS_CARD_POLYGON_VARIANTS[1])
    expect(getCardPolygon(2)).toBe(PROJECTS_CARD_POLYGON_VARIANTS[2])
    expect(getCardPolygon(3)).toBe(PROJECTS_CARD_POLYGON_VARIANTS[0])
  })

  it('meets WCAG AA contrast (>= 4.5:1) on every card surface in the palette rotation', () => {
    expect(PROJECTS_CARD_SURFACES.length).toBeGreaterThanOrEqual(4)
    for (const surface of PROJECTS_CARD_SURFACES) {
      const titleContrast = contrastRatio(surface.textHex, surface.backgroundHex)
      const categoryContrast = contrastRatio(surface.categoryTextHex, surface.backgroundHex)
      expect(titleContrast, `${surface.id} title contrast`).toBeGreaterThanOrEqual(4.5)
      expect(categoryContrast, `${surface.id} category contrast`).toBeGreaterThanOrEqual(4.5)
    }
    expect(getCardSurface(0).id).toBe('navy')
    expect(getCardSurface(4).id).toBe('navy')
  })

  it('renders semantic list markup, Cloudinary g_auto srcset, decorative no-image cards, and closing links', () => {
    const items = [makeProject(0, true), makeProject(1, false), makeProject(2, true)]
    const { container } = render(<Projects items={items} />)

    const list = container.querySelector('ul.projects-card-track')
    expect(list).not.toBeNull()
    expect(list?.querySelectorAll('li.projects-card-item')).toHaveLength(3)

    const link0 = screen.getByRole('link', { name: 'Project 01 Experience' })
    expect(link0).toHaveAttribute('href', '/projects/project-01')

    const imgs = container.querySelectorAll('img.projects-card-img')
    expect(imgs).toHaveLength(2)
    expect(imgs[0]).toHaveAttribute('loading', 'lazy')
    expect(imgs[0]).toHaveAttribute('decoding', 'async')
    expect(imgs[0]).toHaveAttribute('width', String(PROJECTS_CARD_DIMENSIONS.imageSmallWidth))
    expect(imgs[0]).toHaveAttribute('height', String(PROJECTS_CARD_DIMENSIONS.imageSmallHeight))
    expect(imgs[0]?.getAttribute('src')).toContain('c_fill,g_auto,ar_3:4,f_auto,q_auto,w_510')
    expect(imgs[0]?.getAttribute('srcset')).toContain('w_1020')

    // No-image card renders decorative diagonal shape and never invents an <img>
    const decorativeShapes = container.querySelectorAll('.projects-card-decorative-shape')
    expect(decorativeShapes).toHaveLength(1)
    expect(decorativeShapes[0]).toHaveAttribute('aria-hidden', 'true')

    const ghost = container.querySelector('.projects-closing-ghost')
    expect(ghost).toHaveAttribute('aria-hidden', 'true')

    expect(
      screen.getAllByRole('link', { name: /All Case Studies/i }).length
    ).toBeGreaterThanOrEqual(2)
    const startLink = screen.getByRole('link', { name: /Start a Project/i })
    expect(startLink).toHaveAttribute('href', '#contact')
  })

  it('keeps ?previewProjects=1 strictly unavailable outside NODE_ENV=development', () => {
    expect(resolveDevPreviewProjects('1', 'production')).toBeNull()
    expect(resolveDevPreviewProjects('1', 'test')).toBeNull()
    expect(resolveDevPreviewProjects(undefined, 'development')).toBeNull()
    expect(resolveDevPreviewProjects('0', 'development')).toBeNull()

    const devPreview = resolveDevPreviewProjects('1', 'development')
    expect(devPreview).not.toBeNull()
    expect(devPreview).toHaveLength(10)
    expect(devPreview![0]!.slug).toBe('preview-project-01')
    expect(devPreview![0]!.media[0]!.asset.url).toMatch(/^data:image\/svg\+xml/)
  })

  it('renders closing block for 1+ projects with visible color token, upward parallax range, and keyboard-accessible links', () => {
    expect(PROJECTS_CLOSING_GHOST_ALPHA).toBeGreaterThanOrEqual(0.07)
    expect(PROJECTS_CLOSING_GHOST_ALPHA).toBeLessThanOrEqual(0.14)
    expect(PROJECTS_CLOSING_GHOST_COLOR).toBe('rgba(255, 255, 255, 0.11)')
    expect(PROJECTS_CLOSING_PARALLAX_START_VH).toBe(18)
    expect(PROJECTS_CLOSING_PARALLAX_END_VH).toBe(-12)

    // Upward translation as scroll progresses 0 -> 0.5 -> 1
    const y0 = computeClosingGhostTranslateY(0, 900)
    const y50 = computeClosingGhostTranslateY(0.5, 900)
    const y100 = computeClosingGhostTranslateY(1, 900)
    expect(y0).toBeCloseTo(162, 2)
    expect(y50).toBeCloseTo(27, 2)
    expect(y100).toBeCloseTo(-108, 2)
    expect(y0).toBeGreaterThan(y50)
    expect(y50).toBeGreaterThan(y100)

    const { container } = render(<Projects items={[makeProject(0)]} />)
    const closingBlock = container.querySelector('.projects-closing-block') as HTMLElement | null
    expect(closingBlock).not.toBeNull()
    expect(closingBlock?.style.getPropertyValue('--projects-closing-ghost-color')).toBe(
      'rgba(255, 255, 255, 0.11)'
    )

    const ghost = closingBlock?.querySelector('.projects-closing-ghost')
    expect(ghost).toHaveAttribute('aria-hidden', 'true')
    expect(ghost?.textContent).toContain('OUR')
    expect(ghost?.textContent).toContain('WORK')
    expect(ghost?.textContent).toContain('PROJECTS')

    const caseStudiesLink = closingBlock?.querySelector<HTMLAnchorElement>('a[href="/projects"]')
    const startProjectLink = closingBlock?.querySelector<HTMLAnchorElement>('a[href="#contact"]')
    expect(caseStudiesLink).toBeInTheDocument()
    expect(startProjectLink).toBeInTheDocument()
    expect(caseStudiesLink).not.toHaveAttribute('tabindex', '-1')
    expect(startProjectLink).not.toHaveAttribute('tabindex', '-1')
    caseStudiesLink?.focus()
    expect(document.activeElement).toBe(caseStudiesLink)
    startProjectLink?.focus()
    expect(document.activeElement).toBe(startProjectLink)
  })

  it('defines scaled 39vw/82vw card dimensions with 62vh cap and computes safe closing pull-up for 1366x650, 1440x900, and 360x800', () => {
    expect(PROJECTS_CARD_DIMENSIONS.desktopWidthClamp).toContain('39vw')
    expect(PROJECTS_CARD_DIMENSIONS.mobileWidthClamp).toContain('82vw')
    expect(PROJECTS_CARD_DIMENSIONS.maxHeightVh).toBe(62)
    expect(PROJECTS_CARD_DIMENSIONS.aspectRatio).toBe('5 / 3')
    expect(PROJECTS_ZIGZAG_OFFSET_DESKTOP_PX).toBe(29)
    expect(PROJECTS_ZIGZAG_OFFSET_MOBILE_PX).toBe(14)

    // 1440x900 -> cardHeight ~337px
    expect(
      computeClosingMarginTopPx({
        viewportHeight: 900,
        cardHeight: 337,
        zigzagOffsetPx: 29,
      })
    ).toBe(-199)

    // 1366x650 -> cardHeight ~320px (never overlaps card row)
    expect(
      computeClosingMarginTopPx({
        viewportHeight: 650,
        cardHeight: 320,
        zigzagOffsetPx: 29,
      })
    ).toBe(-97)

    // 360x800 -> cardHeight ~177px (400 - 88.5 - 14 - 48 = 249.5 -> -250)
    expect(
      computeClosingMarginTopPx({
        viewportHeight: 800,
        cardHeight: 177,
        zigzagOffsetPx: 14,
      })
    ).toBe(-250)
  })
})
