import { describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import ProductsCollage from '@/sections/ProductsCollage'
import {
  PRODUCTS_COLUMN_SPECS,
  PRODUCTS_FLANK_SCALE_START,
  PRODUCTS_HEADING_OFFSET_PX,
  PRODUCTS_SCROLL_TRACK_DESKTOP_VH,
  assignCollageSlots,
  evaluateCollageStageState,
  smootherstep,
} from '@/lib/products/collage-motion'
import { buildCloudinaryPortraitSrcSet } from '@/lib/media/transforms'
import { ctaHrefSchema, siteSettingsInputSchema } from '@/lib/validation/cms'
import type { PublicProductCollageItem } from '@/lib/services/public-content'

const SAMPLE_COLLAGE_ITEMS: PublicProductCollageItem[] = [
  {
    id: 'm-1',
    projectSlug: 'fintech-suite',
    projectTitle: 'Fintech Suite',
    altText: 'Fintech analytics mobile card',
    url: 'https://res.cloudinary.com/demo/image/upload/v1700000000/stim-portfolio/fintech.png',
    width: 360,
    height: 480,
  },
  {
    id: 'm-2',
    projectSlug: 'commerce-os',
    projectTitle: 'Commerce OS',
    altText: 'Commerce storefront preview',
    url: 'https://res.cloudinary.com/demo/image/upload/v1700000000/stim-portfolio/commerce.png',
    width: 360,
    height: 480,
  },
  {
    id: 'm-3',
    projectSlug: '',
    projectTitle: 'Internal Tool',
    altText: '',
    url: '/brand/generated/og-image.png',
    width: 360,
    height: 480,
  },
]

describe('ProductsCollage animation mapping, responsive slots & validation', () => {
  it('returns null without leaving any wrapper or scroll track when no images are flagged', () => {
    const { container } = render(<ProductsCollage items={[]} />)
    expect(container.firstChild).toBeNull()
    expect(container.querySelector('#products')).toBeNull()
  })

  it('maps scroll progress cleanly from Wall (0%) through Flank (100%)', () => {
    expect(PRODUCTS_SCROLL_TRACK_DESKTOP_VH).toBe(320)
    expect(smootherstep(0)).toBe(0)
    expect(smootherstep(0.5)).toBe(0.5)
    expect(smootherstep(1)).toBe(1)

    const start = evaluateCollageStageState(0)
    const mid = evaluateCollageStageState(0.5)
    const end = evaluateCollageStageState(1)

    expect(start.centerOpacity).toBeCloseTo(1, 3)
    expect(start.headingY).toBeCloseTo(PRODUCTS_HEADING_OFFSET_PX, 1)
    expect(start.flankScale).toBeCloseTo(PRODUCTS_FLANK_SCALE_START, 3)

    expect(mid.centerOpacity).toBeGreaterThan(0)
    expect(mid.centerOpacity).toBeLessThan(1)
    expect(mid.headingY).toBeLessThan(start.headingY)
    expect(mid.flankScale).toBeGreaterThan(PRODUCTS_FLANK_SCALE_START)
    expect(mid.flankScale).toBeLessThan(1)

    expect(end.centerOpacity).toBeCloseTo(0, 3)
    expect(end.headingY).toBeCloseTo(0, 3)
    expect(end.flankScale).toBeCloseTo(1, 3)

    // Each column ends at its target yEndPx parallax offset
    PRODUCTS_COLUMN_SPECS.forEach((col, idx) => {
      expect(start.columnY[idx]).toBeCloseTo(col.yStartPx, 1)
      expect(end.columnY[idx]).toBeCloseTo(col.yEndPx, 1)
    })
  })

  it('fills available slots cleanly without repeating or inventing images and caps at 20', () => {
    const sparseSlots = assignCollageSlots(SAMPLE_COLLAGE_ITEMS)
    const populatedSparse = sparseSlots.filter((s) => s.item !== null)
    expect(populatedSparse).toHaveLength(3)
    expect(sparseSlots.filter((s) => s.item === null).length).toBeGreaterThan(20)

    const manyItems: PublicProductCollageItem[] = Array.from({ length: 25 }, (_, idx) => ({
      id: `item-${idx}`,
      projectSlug: `project-${idx}`,
      projectTitle: `Project ${idx}`,
      altText: `Project ${idx} image`,
      url: `https://res.cloudinary.com/demo/image/upload/v1/p-${idx}.webp`,
      width: 360,
      height: 480,
    }))
    const fullSlots = assignCollageSlots(manyItems)
    const populatedFull = fullSlots.filter((s) => s.item !== null)
    expect(populatedFull).toHaveLength(20)
  })

  it('builds Cloudinary portrait smart-crop 1x/2x URLs and renders accessible markup', () => {
    const crop = buildCloudinaryPortraitSrcSet(SAMPLE_COLLAGE_ITEMS[0]!.url, 360)
    expect(crop.isCloudinary).toBe(true)
    expect(crop.src).toContain('/c_fill,g_auto,ar_3:4,f_auto,q_auto,w_360/')
    expect(crop.srcSet).toContain('w_360/v1700000000/stim-portfolio/fintech.png 360w')
    expect(crop.srcSet).toContain('w_720/v1700000000/stim-portfolio/fintech.png 720w')

    const { container } = render(
      <ProductsCollage
        title="Products we offer"
        subtitle="Real software systems shipped across industries."
        ctaLabel="Start a Project"
        ctaHref="#contact"
        items={SAMPLE_COLLAGE_ITEMS}
      />
    )

    expect(screen.getByRole('heading', { level: 2, name: 'Products we offer' })).toBeVisible()
    expect(screen.getByText('Real software systems shipped across industries.')).toBeInTheDocument()

    const ctaLink = screen.getByRole('link', { name: 'Start a Project' })
    expect(ctaLink).toHaveAttribute('href', '#contact')

    const linkedCard = screen.getAllByRole('link', { name: 'Fintech Suite' })[0]
    expect(linkedCard).toHaveAttribute('href', '/projects/fintech-suite')

    const placeholders = container.querySelectorAll('.products-placeholder-card')
    expect(placeholders.length).toBeGreaterThan(0)
    placeholders.forEach((node) => expect(node).toHaveAttribute('aria-hidden', 'true'))

    const desktopImgs = container.querySelectorAll('.products-desktop-grid img')
    expect(desktopImgs).toHaveLength(3)
    expect(desktopImgs[0]).toHaveAttribute('loading', 'lazy')
    expect(desktopImgs[0]).toHaveAttribute('width', '360')
    expect(desktopImgs[0]).toHaveAttribute('height', '480')
  })

  it('validates products CTA href schemes and length bounds in Zod', () => {
    expect(ctaHrefSchema.safeParse('#contact').success).toBe(true)
    expect(ctaHrefSchema.safeParse('/projects').success).toBe(true)
    expect(ctaHrefSchema.safeParse('https://stimsolutions.com').success).toBe(true)

    expect(ctaHrefSchema.safeParse('javascript:alert(1)').success).toBe(false)
    expect(ctaHrefSchema.safeParse('//evil.example.com').success).toBe(false)
    expect(ctaHrefSchema.safeParse('http://insecure.example.com').success).toBe(false)
    expect(ctaHrefSchema.safeParse('data:text/html,hi').success).toBe(false)

    const validBase = {
      companyName: 'Stim Solutions',
      tagline: 'Build. Scale. Grow.',
      heroEyebrow: 'Tech · Creative',
      heroHeadline: 'Where Tech\nMeets Creativity',
      heroSubheadline: 'Building exceptional digital products.',
      processTitle: 'How the work gets done',
      processSubtitle: '',
      productsTitle: 'Products we offer',
      productsSubtitle: '',
      productsCtaLabel: 'Start a Project',
      productsCtaHref: '#contact',
      aboutEyebrow: 'About',
      aboutTitle: 'About Us',
      aboutText: 'Long enough description text for about section.',
      contactEmail: 'hello@stimsolutions.com',
      contactWebsite: 'www.stimsolutions.com',
      contactHours: 'Mon–Fri, 9am–6pm',
      footerTagline: 'Footer tagline here.',
      socialLinks: {},
      footerLinks: [],
      marqueeMedia: [],
      decorativeImages: {},
      seoTitle: 'Stim Solutions',
      seoDescription: 'A tech creative agency building bold products.',
    }

    expect(siteSettingsInputSchema.safeParse(validBase).success).toBe(true)
    expect(siteSettingsInputSchema.safeParse({ ...validBase, productsTitle: '' }).success).toBe(
      false
    )
    expect(
      siteSettingsInputSchema.safeParse({ ...validBase, productsTitle: 'x'.repeat(81) }).success
    ).toBe(false)
    expect(
      siteSettingsInputSchema.safeParse({ ...validBase, productsSubtitle: 'x'.repeat(201) }).success
    ).toBe(false)
    expect(
      siteSettingsInputSchema.safeParse({ ...validBase, productsCtaLabel: 'x'.repeat(41) }).success
    ).toBe(false)
  })
})
