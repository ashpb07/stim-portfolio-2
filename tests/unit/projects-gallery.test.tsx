import { describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import Projects from '@/sections/Projects'
import {
  PROJECTS_CARD_DIMENSIONS,
  PROJECTS_CARD_POLYGON_VARIANTS,
  PROJECTS_CARD_SURFACES,
  PROJECTS_MIN_SCROLL_VH,
  PROJECTS_ZIGZAG_OFFSET_DESKTOP_PX,
  PROJECTS_ZIGZAG_OFFSET_MOBILE_PX,
  computeCardFocusScrollY,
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

    expect(container.querySelector('.projects-closing-ghost')).toBeNull()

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

  it('renders closing block with only the two accessible links and zero ghost text elements', () => {
    const { container } = render(<Projects items={[makeProject(0)]} />)
    const closingBlock = container.querySelector('.projects-closing-block') as HTMLElement | null
    expect(closingBlock).not.toBeNull()
    expect(closingBlock).not.toHaveAttribute('aria-hidden')

    expect(closingBlock?.querySelector('.projects-closing-ghost')).toBeNull()
    expect(closingBlock?.querySelector('.projects-closing-defs-svg')).toBeNull()
    expect(closingBlock?.querySelectorAll('.projects-closing-line-motion')).toHaveLength(0)
    expect(closingBlock?.querySelectorAll('.projects-closing-sweep-layer')).toHaveLength(0)
    expect(closingBlock?.textContent).not.toContain('OUR')
    expect(closingBlock?.textContent).not.toContain('WORK')
    expect(closingBlock?.textContent).not.toContain('PROJECTS')

    const links = Array.from(closingBlock?.querySelectorAll<HTMLAnchorElement>('a') ?? [])
    expect(links).toHaveLength(2)

    const caseStudiesLink = links[0]
    const startProjectLink = links[1]
    expect(caseStudiesLink).toHaveAttribute('href', '/projects')
    expect(caseStudiesLink).toHaveTextContent('All Case Studies')
    expect(startProjectLink).toHaveAttribute('href', '#contact')
    expect(startProjectLink).toHaveTextContent('Start a Project')

    for (const link of links) {
      expect(link).not.toHaveAttribute('aria-hidden')
      expect(link).not.toHaveAttribute('tabindex', '-1')
    }
    expect(closingBlock?.querySelector('.projects-closing-links')).not.toHaveAttribute(
      'aria-hidden'
    )

    caseStudiesLink?.focus()
    expect(document.activeElement).toBe(caseStudiesLink)
    startProjectLink?.focus()
    expect(document.activeElement).toBe(startProjectLink)
  })

  it('defines scaled 39vw/82vw card dimensions with 62vh cap and proportional zig-zag offsets', () => {
    expect(PROJECTS_CARD_DIMENSIONS.desktopWidthClamp).toContain('39vw')
    expect(PROJECTS_CARD_DIMENSIONS.mobileWidthClamp).toContain('82vw')
    expect(PROJECTS_CARD_DIMENSIONS.maxHeightVh).toBe(62)
    expect(PROJECTS_CARD_DIMENSIONS.aspectRatio).toBe('5 / 3')
    expect(PROJECTS_ZIGZAG_OFFSET_DESKTOP_PX).toBe(29)
    expect(PROJECTS_ZIGZAG_OFFSET_MOBILE_PX).toBe(14)
  })
})
