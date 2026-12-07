import { describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import Projects from '@/sections/Projects'
import {
  CLOSING_GHOST_FILL_COLOR,
  CLOSING_GHOST_STROKE_COLOR,
  CLOSING_LINE_X_DESKTOP_VW,
  CLOSING_LINE_X_MOBILE_VW,
  CLOSING_SCALE_END,
  CLOSING_SCALE_START,
  CLOSING_SKEW_END_DEG,
  CLOSING_SKEW_START_DEG,
  CLOSING_SWEEP_END_PCT,
  CLOSING_SWEEP_START_PCT,
  evaluateClosingLineMotion,
  evaluateClosingLinksMotion,
} from '@/lib/projects/closing-motion'
import {
  PROJECTS_CARD_DIMENSIONS,
  PROJECTS_CARD_POLYGON_VARIANTS,
  PROJECTS_CARD_SURFACES,
  PROJECTS_CLOSING_GHOST_ALPHA,
  PROJECTS_CLOSING_GHOST_COLOR,
  PROJECTS_CLOSING_PARALLAX_END_VH,
  PROJECTS_CLOSING_PARALLAX_START_VH,
  PROJECTS_MIN_SCROLL_VH,
  PROJECTS_ZIGZAG_OFFSET_DESKTOP_PX,
  PROJECTS_ZIGZAG_OFFSET_MOBILE_PX,
  computeCardFocusScrollY,
  computeClosingGhostTranslateY,
  computeClosingMarginTopPx,
  computeMaxTranslateX,
  computeTrackScrollSpec,
  computeTrackTranslateX,
  contrastRatio,
  formatProjectCardNumber,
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

  it('always activates pinned horizontal scroll for 1+ projects (unless reduced motion) and never renders static wrap', () => {
    expect(PROJECTS_MIN_SCROLL_VH).toBe(0.6)
    expect(shouldPinProjectsGallery(0, false)).toBe(false)
    expect(shouldPinProjectsGallery(1, false)).toBe(true)
    expect(shouldPinProjectsGallery(3, false)).toBe(true)
    expect(shouldPinProjectsGallery(5, false)).toBe(true)
    expect(shouldPinProjectsGallery(3, true)).toBe(false)

    const oneProject = [makeProject(0)]
    const { container, rerender } = render(<Projects items={oneProject} />)
    expect(container.querySelector('#projects')).toHaveAttribute('data-projects-mode', 'pinned')
    expect(container.querySelector('.projects-sticky-stage')).not.toBeNull()
    expect(container.querySelector('.projects-static-wrap')).toBeNull()

    const threeProjects = Array.from({ length: 3 }, (_, i) => makeProject(i))
    rerender(<Projects items={threeProjects} />)
    expect(container.querySelector('#projects')).toHaveAttribute('data-projects-mode', 'pinned')
    expect(container.querySelector('.projects-sticky-stage')).not.toBeNull()
    expect(container.querySelector('.projects-static-wrap')).toBeNull()
  })

  it('derives card numbers 01, 02, 03 left-to-right from sorted DOM order regardless of stored numberLabel', () => {
    expect(formatProjectCardNumber(0)).toBe('01')
    expect(formatProjectCardNumber(1)).toBe('02')
    expect(formatProjectCardNumber(9)).toBe('10')

    const reorderedItems: PublicProject[] = [
      { ...makeProject(1), slug: 'aura', title: 'Aura Brand System', numberLabel: '02' },
      { ...makeProject(0), slug: 'novapay', title: 'NovaPay Dashboard', numberLabel: '01' },
      { ...makeProject(2), slug: 'solaris', title: 'Solaris Digital', numberLabel: '03' },
    ]
    const { container } = render(<Projects items={reorderedItems} />)
    const badges = Array.from(container.querySelectorAll('.projects-card-badge')).map(
      (el) => el.textContent
    )
    const links = Array.from(container.querySelectorAll('a.projects-card-link')).map((el) =>
      el.getAttribute('aria-label')
    )
    expect(links).toEqual(['Aura Brand System', 'NovaPay Dashboard', 'Solaris Digital'])
    expect(badges).toEqual(['01', '02', '03'])
  })

  it('enforces minimum 0.6*vh scroll travel for few cards so 1-3 card rows still pin and slide', () => {
    // 3 cards at 1440x900: trackWidth - viewportWidth = 425px < 0.6 * 900 (540px)
    const threeCardSpec = computeTrackScrollSpec({
      trackWidth: 1865,
      viewportWidth: 1440,
      viewportHeight: 900,
      ratio: 1.0,
      endHoldVh: 0.22,
    })
    expect(threeCardSpec.maxTranslateX).toBe(425)
    expect(threeCardSpec.scrollTravelPx).toBe(540)
    expect(threeCardSpec.holdPx).toBe(198)
    expect(threeCardSpec.scrollDistancePx).toBe(738)

    // Ratio scales the 0.6*vh floor cleanly
    const scaledSpec = computeTrackScrollSpec({
      trackWidth: 1865,
      viewportWidth: 1440,
      viewportHeight: 900,
      ratio: 1.5,
      endHoldVh: 0,
    })
    expect(scaledSpec.scrollTravelPx).toBe(810)

    // 1-2 cards where trackWidth <= viewportWidth still get 0.6*vh pin travel
    const oneCardSpec = computeTrackScrollSpec({
      trackWidth: 700,
      viewportWidth: 1440,
      viewportHeight: 900,
      ratio: 1.0,
      endHoldVh: 0.22,
    })
    expect(oneCardSpec.maxTranslateX).toBe(0)
    expect(oneCardSpec.scrollTravelPx).toBe(540)
    expect(oneCardSpec.scrollDistancePx).toBeGreaterThanOrEqual(540)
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

  it('renders closing block for 1+ projects with dim/outlined SVG masks, staggered sweeps, opposing line math, and keyboard-accessible links', () => {
    expect(PROJECTS_CLOSING_GHOST_ALPHA).toBeGreaterThanOrEqual(0.07)
    expect(PROJECTS_CLOSING_GHOST_ALPHA).toBeLessThanOrEqual(0.14)
    expect(PROJECTS_CLOSING_GHOST_COLOR).toBe('rgba(255, 255, 255, 0.11)')
    expect(PROJECTS_CLOSING_PARALLAX_START_VH).toBe(18)
    expect(PROJECTS_CLOSING_PARALLAX_END_VH).toBe(-12)

    expect(CLOSING_GHOST_FILL_COLOR).toBe('rgba(255, 255, 255, 0.10)')
    expect(CLOSING_GHOST_STROKE_COLOR).toBe('rgba(255, 255, 255, 0.22)')

    // Upward translation helper stays intact
    const y0 = computeClosingGhostTranslateY(0, 900)
    const y50 = computeClosingGhostTranslateY(0.5, 900)
    const y100 = computeClosingGhostTranslateY(1, 900)
    expect(y0).toBeCloseTo(162, 2)
    expect(y50).toBeCloseTo(27, 2)
    expect(y100).toBeCloseTo(-108, 2)

    // Opposing line offsets (+14vw -> 0 -> -14vw alternating across 3 lines, +/-6vw mobile)
    const l0Start = evaluateClosingLineMotion(0, 0, 1440, 900, false)
    const l1Start = evaluateClosingLineMotion(1, 0, 1440, 900, false)
    const l2Start = evaluateClosingLineMotion(2, 0, 1440, 900, false)
    const desktopAmp = (CLOSING_LINE_X_DESKTOP_VW / 100) * 1440
    expect(l0Start.xPx).toBeCloseTo(desktopAmp, 2)
    expect(l1Start.xPx).toBeCloseTo(-desktopAmp, 2)
    expect(l2Start.xPx).toBeCloseTo(desktopAmp, 2)
    expect(l0Start.yPx).toBeGreaterThan(l1Start.yPx)
    expect(l1Start.yPx).toBeGreaterThan(l2Start.yPx)
    expect(l0Start.skewDeg).toBeCloseTo(CLOSING_SKEW_START_DEG, 2)
    expect(l0Start.scale).toBeCloseTo(CLOSING_SCALE_START, 3)
    expect(l0Start.sweepTranslatePct).toBeCloseTo(CLOSING_SWEEP_START_PCT, 2)

    const l0Mid = evaluateClosingLineMotion(0, 0.5, 1440, 900, false)
    const l1Mid = evaluateClosingLineMotion(1, 0.5, 1440, 900, false)
    expect(l0Mid.xPx).toBeCloseTo(0, 2)
    expect(l1Mid.xPx).toBeCloseTo(0, 2)
    // Line 0 sweeps ahead of Line 1 and Line 2 at midpoint
    const l2Mid = evaluateClosingLineMotion(2, 0.5, 1440, 900, false)
    expect(l0Mid.sweepTranslatePct).toBeGreaterThan(l1Mid.sweepTranslatePct)
    expect(l1Mid.sweepTranslatePct).toBeGreaterThan(l2Mid.sweepTranslatePct)

    const l0End = evaluateClosingLineMotion(0, 1, 1440, 900, false)
    const l1End = evaluateClosingLineMotion(1, 1, 1440, 900, false)
    expect(l0End.xPx).toBeCloseTo(-desktopAmp, 2)
    expect(l1End.xPx).toBeCloseTo(desktopAmp, 2)
    expect(l0End.skewDeg).toBeCloseTo(CLOSING_SKEW_END_DEG, 2)
    expect(l0End.scale).toBeCloseTo(CLOSING_SCALE_END, 3)
    expect(l0End.sweepTranslatePct).toBeCloseTo(CLOSING_SWEEP_END_PCT, 2)
    expect(l0End.opacity).toBe(1)

    const mobileStart = evaluateClosingLineMotion(0, 0, 360, 800, true)
    expect(mobileStart.xPx).toBeCloseTo((CLOSING_LINE_X_MOBILE_VW / 100) * 360, 2)

    const linksStart = evaluateClosingLinksMotion(0)
    const linksEnd = evaluateClosingLinksMotion(1)
    expect(linksStart.opacity).toBe(0)
    expect(linksStart.yPx).toBe(24)
    expect(linksEnd.opacity).toBe(1)
    expect(linksEnd.yPx).toBe(0)

    const { container } = render(<Projects items={[makeProject(0)]} />)
    const closingBlock = container.querySelector('.projects-closing-block') as HTMLElement | null
    expect(closingBlock).not.toBeNull()

    const ghost = closingBlock?.querySelector('.projects-closing-ghost')
    expect(ghost).toHaveAttribute('aria-hidden', 'true')
    const svgTexts = closingBlock?.querySelectorAll('.projects-closing-defs-svg text')
    expect(svgTexts).toHaveLength(3)
    expect(closingBlock?.textContent).toContain('OUR')
    expect(closingBlock?.textContent).toContain('WORK')
    expect(closingBlock?.textContent).toContain('PROJECTS')

    expect(closingBlock?.querySelectorAll('.projects-closing-line-base use')).toHaveLength(3)
    expect(closingBlock?.querySelectorAll('.projects-closing-sweep-layer')).toHaveLength(3)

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
