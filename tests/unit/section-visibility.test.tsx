import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import ProductsCollage from '@/sections/ProductsCollage'
import {
  getToggleableSectionDefinition,
  isSectionVisible,
  isToggleableSectionId,
  parseSectionVisibility,
  resolveSectionVisibility,
  TOGGLEABLE_SECTIONS,
} from '@/lib/sections/visibility'

vi.mock('next/link', () => ({
  default: ({
    children,
    href,
    ...rest
  }: {
    children: React.ReactNode
    href: string
    [key: string]: unknown
  }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}))

describe('section visibility registry & parsing', () => {
  it('registers projects section with defaultVisible true', () => {
    expect(TOGGLEABLE_SECTIONS.length).toBeGreaterThanOrEqual(1)
    const projectsDef = getToggleableSectionDefinition('projects')
    expect(projectsDef).toEqual({
      id: 'projects',
      label: 'Projects section',
      description:
        'When off, the Projects gallery, its menu and footer links and the /projects pages are hidden on the website. Projects marked for the Products collage still appear in Products we offer.',
      defaultVisible: true,
    })
    expect(isToggleableSectionId('projects')).toBe(true)
    expect(isToggleableSectionId('nonexistent')).toBe(false)
  })

  it('treats missing, null, or undefined keys as visible', () => {
    expect(isSectionVisible(undefined, 'projects')).toBe(true)
    expect(isSectionVisible(null, 'projects')).toBe(true)
    expect(isSectionVisible({}, 'projects')).toBe(true)
    expect(isSectionVisible({ projects: true }, 'projects')).toBe(true)
    expect(isSectionVisible({ projects: false }, 'projects')).toBe(false)
  })

  it('parses valid booleans and ignores malformed or unknown values', () => {
    expect(parseSectionVisibility(null)).toEqual({})
    expect(parseSectionVisibility(undefined)).toEqual({})
    expect(parseSectionVisibility([])).toEqual({})
    expect(parseSectionVisibility('projects')).toEqual({})
    expect(parseSectionVisibility({ projects: 'false', extra: true })).toEqual({})
    expect(parseSectionVisibility({ projects: false, extra: true })).toEqual({ projects: false })
    expect(parseSectionVisibility({ projects: true })).toEqual({ projects: true })
  })

  it('resolves all registered sections with defaults', () => {
    expect(resolveSectionVisibility(null)).toEqual({ projects: true })
    expect(resolveSectionVisibility({})).toEqual({ projects: true })
    expect(resolveSectionVisibility({ projects: false })).toEqual({ projects: false })
  })
})

describe('ProductsCollage linkToProjects prop', () => {
  const sampleItems = [
    {
      id: 'pm-1',
      projectSlug: 'sample-project',
      projectTitle: 'Sample Project',
      altText: 'Sample cover',
      url: 'https://res.cloudinary.com/demo/image/upload/sample.jpg',
      width: 360,
      height: 480,
    },
  ]

  it('links collage cards to project pages when linkToProjects is true', () => {
    render(<ProductsCollage items={sampleItems} linkToProjects />)
    const links = screen.getAllByRole('link', { name: 'Sample Project' })
    expect(links.length).toBeGreaterThan(0)
    expect(links[0]).toHaveAttribute('href', '/projects/sample-project')
  })

  it('renders collage cards as non-links when linkToProjects is false', () => {
    render(<ProductsCollage items={sampleItems} linkToProjects={false} />)
    expect(screen.queryByRole('link', { name: 'Sample Project' })).toBeNull()
    expect(screen.getAllByAltText('Sample cover').length).toBeGreaterThan(0)
  })
})
