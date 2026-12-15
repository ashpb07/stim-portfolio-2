import {
  TOGGLEABLE_SECTION_IDS,
  type SectionVisibilityConfig,
  type ToggleableSectionId,
} from '@/db/schema'

export type { SectionVisibilityConfig, ToggleableSectionId }

export interface ToggleableSectionDefinition {
  id: ToggleableSectionId
  label: string
  description: string
  defaultVisible: boolean
}

/**
 * Typed registry of toggleable public sections.
 * Add new section IDs to `TOGGLEABLE_SECTION_IDS` in `src/db/schema.ts` and register them here.
 * A missing key in `site_settings.section_visibility` always resolves to `defaultVisible` (`true`).
 */
export const TOGGLEABLE_SECTIONS: readonly ToggleableSectionDefinition[] = [
  {
    id: 'projects',
    label: 'Projects section',
    description:
      'When off, the Projects gallery, its menu and footer links and the /projects pages are hidden on the website. Projects marked for the Products collage still appear in Products we offer.',
    defaultVisible: true,
  },
] as const

const SECTION_DEFINITION_MAP: ReadonlyMap<ToggleableSectionId, ToggleableSectionDefinition> =
  new Map(TOGGLEABLE_SECTIONS.map((entry) => [entry.id, entry]))

export function isToggleableSectionId(value: string): value is ToggleableSectionId {
  return (TOGGLEABLE_SECTION_IDS as readonly string[]).includes(value)
}

export function getToggleableSectionDefinition(
  id: ToggleableSectionId
): ToggleableSectionDefinition {
  const def = SECTION_DEFINITION_MAP.get(id)
  if (!def) {
    throw new Error(`Unknown toggleable section: ${id}`)
  }
  return def
}

/**
 * Safely parses `site_settings.section_visibility` from DB or unknown input.
 * Tolerates null, undefined, or malformed payloads by returning `{}` (all defaults apply).
 */
export function parseSectionVisibility(raw: unknown): SectionVisibilityConfig {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return {}
  }
  const result: SectionVisibilityConfig = {}
  for (const id of TOGGLEABLE_SECTION_IDS) {
    const val = (raw as Record<string, unknown>)[id]
    if (typeof val === 'boolean') {
      result[id] = val
    }
  }
  return result
}

/**
 * Returns whether a registered section should be visible on the public site.
 * Missing keys or null/undefined visibility maps default to the registry's `defaultVisible` (`true`).
 */
export function isSectionVisible(
  visibility: SectionVisibilityConfig | null | undefined,
  id: ToggleableSectionId
): boolean {
  const def = getToggleableSectionDefinition(id)
  if (!visibility || typeof visibility !== 'object') {
    return def.defaultVisible
  }
  const explicit = visibility[id]
  return typeof explicit === 'boolean' ? explicit : def.defaultVisible
}

/**
 * Resolves all registered toggleable sections to concrete boolean values.
 */
export function resolveSectionVisibility(
  visibility: SectionVisibilityConfig | null | undefined
): Record<ToggleableSectionId, boolean> {
  const resolved = {} as Record<ToggleableSectionId, boolean>
  for (const entry of TOGGLEABLE_SECTIONS) {
    resolved[entry.id] = isSectionVisible(visibility, entry.id)
  }
  return resolved
}
