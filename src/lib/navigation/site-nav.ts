import type { SocialLinks } from '@/db/schema'

export type NavTheme = 'light' | 'dark'

export type HomeSectionKey =
  | 'about'
  | 'process'
  | 'services'
  | 'products'
  | 'projects'
  | 'pricing'
  | 'team'
  | 'testimonials'
  | 'contact'

export interface VisibleSections {
  about?: boolean
  process?: boolean
  services?: boolean
  products?: boolean
  projects?: boolean
  pricing?: boolean
  team?: boolean
  testimonials?: boolean
  contact?: boolean
}

export interface HomeSectionNavItem {
  key: HomeSectionKey
  label: string
  hash: `#${HomeSectionKey}`
  navTheme: NavTheme
  defaultVisible: boolean
}

/**
 * Single authoritative public section order matching HomePage composition (`src/app/page.tsx`).
 * Both the Menu overlay and section theme defaults derive from this array.
 */
export const HOME_SECTION_SEQUENCE: readonly HomeSectionNavItem[] = [
  { key: 'about', label: 'About', hash: '#about', navTheme: 'dark', defaultVisible: true },
  { key: 'process', label: 'Process', hash: '#process', navTheme: 'dark', defaultVisible: false },
  {
    key: 'services',
    label: 'Services',
    hash: '#services',
    navTheme: 'light',
    defaultVisible: true,
  },
  {
    key: 'products',
    label: 'Products',
    hash: '#products',
    navTheme: 'light',
    defaultVisible: false,
  },
  {
    key: 'projects',
    label: 'Projects',
    hash: '#projects',
    navTheme: 'dark',
    defaultVisible: false,
  },
  { key: 'pricing', label: 'Pricing', hash: '#pricing', navTheme: 'light', defaultVisible: false },
  { key: 'team', label: 'Team', hash: '#team', navTheme: 'dark', defaultVisible: false },
  {
    key: 'testimonials',
    label: 'Testimonials',
    hash: '#testimonials',
    navTheme: 'dark',
    defaultVisible: false,
  },
  { key: 'contact', label: 'Contact', hash: '#contact', navTheme: 'light', defaultVisible: true },
] as const

export const DEFAULT_VISIBLE_SECTIONS: VisibleSections = {
  about: true,
  process: false,
  services: true,
  products: false,
  projects: false,
  pricing: false,
  team: false,
  testimonials: false,
  contact: true,
}

export interface NavLinkEntry {
  key: HomeSectionKey
  label: string
  href: string
}

export function buildSectionNavLinks(
  visibleSections: VisibleSections = DEFAULT_VISIBLE_SECTIONS,
  basePath: '' | '/' = ''
): NavLinkEntry[] {
  return HOME_SECTION_SEQUENCE.filter((item) => {
    const flag = visibleSections[item.key]
    return item.defaultVisible ? flag !== false : Boolean(flag)
  }).map((item) => ({
    key: item.key,
    label: item.label,
    href: `${basePath}${item.hash}`,
  }))
}

export interface OverlaySocialLink {
  key: keyof SocialLinks
  label: string
  href: string
}

const SOCIAL_LABELS: Array<{ key: keyof SocialLinks; label: string }> = [
  { key: 'x', label: 'X' },
  { key: 'linkedin', label: 'LinkedIn' },
  { key: 'behance', label: 'Behance' },
  { key: 'github', label: 'GitHub' },
]

export function filterOverlaySocialLinks(socialLinks?: SocialLinks): OverlaySocialLink[] {
  if (!socialLinks) return []
  return SOCIAL_LABELS.reduce<OverlaySocialLink[]>((acc, item) => {
    const raw = socialLinks[item.key]?.trim()
    if (raw && (raw.startsWith('https://') || raw.startsWith('http://'))) {
      acc.push({ key: item.key, label: item.label, href: raw })
    }
    return acc
  }, [])
}

export interface ObservedThemeNode {
  theme: NavTheme
  intersecting: boolean
  top: number
  bottom: number
}

/**
 * Pure theme resolver given DOM-ordered themed sections and a vertical probe coordinate (header center).
 * Picks the last intersecting section in DOM order (topmost overlapping band),
 * or falls back to the nearest section above the probe line, or `fallbackTheme`.
 */
export function resolveActiveNavTheme(
  nodes: readonly ObservedThemeNode[],
  probeY = 48,
  fallbackTheme: NavTheme = 'dark'
): NavTheme {
  for (let i = nodes.length - 1; i >= 0; i--) {
    if (nodes[i]?.intersecting) {
      return nodes[i]!.theme
    }
  }

  for (let i = nodes.length - 1; i >= 0; i--) {
    const node = nodes[i]
    if (node && node.top <= probeY && node.bottom > 0) {
      return node.theme
    }
  }

  for (let i = nodes.length - 1; i >= 0; i--) {
    const node = nodes[i]
    if (node && node.top <= probeY) {
      return node.theme
    }
  }

  return nodes[0]?.theme ?? fallbackTheme
}
