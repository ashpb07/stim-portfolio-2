export interface ProjectCardSurface {
  id: 'navy' | 'accent' | 'accent-light' | 'neutral'
  label: string
  backgroundCss: string
  /** Representative resolved hex used for automated WCAG AA contrast checks */
  backgroundHex: string
  textHex: string
  categoryTextHex: string
  badgeBorderCss: string
  decorativeFillCss: string
}

export interface ProjectCardDimensions {
  desktopWidthClamp: string
  mobileWidthClamp: string
  maxHeightVh: number
  aspectRatio: string
  imageSmallWidth: number
  imageSmallHeight: number
}

/** Single source of truth for card sizing (~20% larger than 32.4vw, capped at 62vh while keeping 5:3) */
export const PROJECTS_CARD_DIMENSIONS: ProjectCardDimensions = {
  desktopWidthClamp: 'clamp(280px, 39vw, 820px)',
  mobileWidthClamp: 'clamp(240px, 82vw, 540px)',
  maxHeightVh: 62,
  aspectRatio: '5 / 3',
  imageSmallWidth: 510,
  imageSmallHeight: 680,
} as const

/** Minimum scroll travel fraction of viewport height so tracks with 1–3 cards still pin & slide cleanly */
export const PROJECTS_MIN_SCROLL_VH = 0.6

/** Ratio of vertical scroll travel to horizontal track overflow (measured from reference video) */
export const PROJECTS_SCROLL_DISTANCE_RATIO = 1.0

/** Extra scroll hold at 100% travel (fraction of viewport height) so the last card rests briefly in view */
export const PROJECTS_END_HOLD_VH = 0.22

/** Closing block ghost text color token (faint silhouette visible on dim & bright displays) */
export const PROJECTS_CLOSING_GHOST_ALPHA = 0.11
export const PROJECTS_CLOSING_GHOST_COLOR = 'rgba(255, 255, 255, 0.11)'

/** Closing block ghost text vertical parallax range in vh (+18vh -> -12vh upward as user scrolls) */
export const PROJECTS_CLOSING_PARALLAX_START_VH = 18
export const PROJECTS_CLOSING_PARALLAX_END_VH = -12

/** Critically damped spring parameters driving horizontal track translation */
export const PROJECTS_SPRING = {
  stiffness: 105,
  damping: 30,
  mass: 0.8,
  restDelta: 0.0005,
} as const

/** Zig-zag vertical half-offset (px) on desktop (total stagger = 58px, +20% proportional to 39vw cards) */
export const PROJECTS_ZIGZAG_OFFSET_DESKTOP_PX = 29

/** Zig-zag vertical half-offset (px) on viewports < 768px (total stagger = 28px) */
export const PROJECTS_ZIGZAG_OFFSET_MOBILE_PX = 14

/** Maximum number of card cover images promoted to eager loading / pre-decoding near the stage */
export const PROJECTS_EAGER_PREDECODE_LIMIT = 8

/**
 * Three irregular right-side photo clip-path polygon variants traced directly
 * from the reference frames and alternating across cards (index % 3).
 */
export const PROJECTS_CARD_POLYGON_VARIANTS = [
  'polygon(57.4% 0%, 33.8% 64.6%, 100% 93.2%, 100% 0%)',
  'polygon(51.6% 0%, 41.0% 32.6%, 67.3% 81.8%, 100% 56.5%, 100% 0%)',
  'polygon(57.6% 0%, 43.8% 52.8%, 86.5% 89.6%, 100% 73.2%, 100% 0%)',
] as const

/**
 * Site palette card surfaces rotated in a fixed pattern across cards.
 * Uses existing CSS variables (--accent, --accent-2, --mid) with WCAG AA (>= 4.5:1) verified text contrast.
 */
export const PROJECTS_CARD_SURFACES: readonly ProjectCardSurface[] = [
  {
    id: 'navy',
    label: 'Deep Navy',
    backgroundCss: 'color-mix(in srgb, var(--accent) 42%, #000d20)',
    backgroundHex: '#08254a',
    textHex: '#ffffff',
    categoryTextHex: '#dbeafe',
    badgeBorderCss: 'rgba(255, 255, 255, 0.45)',
    decorativeFillCss: 'rgba(255, 255, 255, 0.06)',
  },
  {
    id: 'accent',
    label: 'Accent Blue',
    backgroundCss: 'var(--accent)',
    backgroundHex: '#0071e3',
    textHex: '#ffffff',
    categoryTextHex: '#ffffff',
    badgeBorderCss: 'rgba(255, 255, 255, 0.6)',
    decorativeFillCss: 'rgba(255, 255, 255, 0.1)',
  },
  {
    id: 'accent-light',
    label: 'Lighter Accent Blue',
    backgroundCss: 'color-mix(in srgb, var(--accent-2) 60%, #08254a)',
    backgroundHex: '#2275a2',
    textHex: '#ffffff',
    categoryTextHex: '#ffffff',
    badgeBorderCss: 'rgba(255, 255, 255, 0.6)',
    decorativeFillCss: 'rgba(255, 255, 255, 0.1)',
  },
  {
    id: 'neutral',
    label: 'Dark Neutral',
    backgroundCss: 'var(--mid)',
    backgroundHex: '#1c1c1e',
    textHex: '#ffffff',
    categoryTextHex: '#e5e7eb',
    badgeBorderCss: 'rgba(255, 255, 255, 0.42)',
    decorativeFillCss: 'rgba(255, 255, 255, 0.06)',
  },
] as const

export function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0
  if (value <= 0) return 0
  if (value >= 1) return 1
  return value
}

export function shouldPinProjectsGallery(count: number, reducedMotion: boolean): boolean {
  return !reducedMotion && count >= 1
}

export function formatProjectCardNumber(index: number): string {
  const safePos = Math.max(1, Math.trunc(index) + 1)
  return String(safePos).padStart(2, '0')
}

export function getCardPolygon(index: number): string {
  const safeIndex = Math.abs(Math.trunc(index)) % PROJECTS_CARD_POLYGON_VARIANTS.length
  return PROJECTS_CARD_POLYGON_VARIANTS[safeIndex]!
}

export function getCardSurface(index: number): ProjectCardSurface {
  const safeIndex = Math.abs(Math.trunc(index)) % PROJECTS_CARD_SURFACES.length
  return PROJECTS_CARD_SURFACES[safeIndex]!
}

export function computeMaxTranslateX(trackWidth: number, viewportWidth: number): number {
  if (!Number.isFinite(trackWidth) || !Number.isFinite(viewportWidth)) return 0
  return Math.max(0, trackWidth - viewportWidth)
}

export interface TrackScrollSpec {
  maxTranslateX: number
  scrollTravelPx: number
  holdPx: number
  scrollDistancePx: number
  containerHeightPx: number
  holdFraction: number
}

export function computeTrackScrollSpec({
  trackWidth,
  viewportWidth,
  viewportHeight,
  ratio = PROJECTS_SCROLL_DISTANCE_RATIO,
  endHoldVh = PROJECTS_END_HOLD_VH,
  minScrollVh = PROJECTS_MIN_SCROLL_VH,
}: {
  trackWidth: number
  viewportWidth: number
  viewportHeight: number
  ratio?: number
  endHoldVh?: number
  minScrollVh?: number
}): TrackScrollSpec {
  const safeVh = Math.max(1, Number.isFinite(viewportHeight) ? viewportHeight : 900)
  const maxTranslateX = computeMaxTranslateX(trackWidth, viewportWidth)
  const effectiveOverflow = Math.max(maxTranslateX, safeVh * Math.max(0, minScrollVh))
  const scrollTravelPx = effectiveOverflow * Math.max(0.1, ratio)
  const holdPx = trackWidth > 0 ? Math.round(safeVh * Math.max(0, endHoldVh)) : 0
  const scrollDistancePx = Math.max(1, scrollTravelPx + holdPx)
  const containerHeightPx = safeVh + scrollDistancePx
  const holdFraction = maxTranslateX > 0 ? holdPx / scrollDistancePx : 0

  return {
    maxTranslateX,
    scrollTravelPx,
    holdPx,
    scrollDistancePx,
    containerHeightPx,
    holdFraction,
  }
}

export function computeTrackTranslateX(
  progress: number,
  maxTranslateX: number,
  holdFraction = 0
): number {
  if (maxTranslateX <= 0) return 0
  const activeBudget = Math.max(0.01, 1 - clamp01(holdFraction))
  const travelProgress = clamp01(clamp01(progress) / activeBudget)
  const x = -maxTranslateX * travelProgress
  return Object.is(x, -0) ? 0 : x
}

export function computeClosingGhostTranslateY(
  progress: number,
  viewportHeight: number,
  startVh = PROJECTS_CLOSING_PARALLAX_START_VH,
  endVh = PROJECTS_CLOSING_PARALLAX_END_VH
): number {
  const t = clamp01(progress)
  const vh = Math.max(1, Number.isFinite(viewportHeight) ? viewportHeight : 900)
  const startPx = (startVh / 100) * vh
  const endPx = (endVh / 100) * vh
  const y = startPx + (endPx - startPx) * t
  return Object.is(y, -0) ? 0 : y
}

export function computeClosingMarginTopPx({
  viewportHeight,
  cardHeight,
  zigzagOffsetPx,
  desiredGapVh = 6,
}: {
  viewportHeight: number
  cardHeight: number
  zigzagOffsetPx: number
  desiredGapVh?: number
}): number {
  const vh = Math.max(1, Number.isFinite(viewportHeight) ? viewportHeight : 900)
  const emptyBelowCards = Math.max(0, vh / 2 - cardHeight / 2 - Math.max(0, zigzagOffsetPx))
  const desiredGapPx = Math.round(vh * (desiredGapVh / 100))
  const pullUp = Math.max(0, emptyBelowCards - desiredGapPx)
  return pullUp === 0 ? 0 : -Math.round(pullUp)
}

export function computeCardFocusScrollY({
  cardLeft,
  cardWidth,
  viewportWidth,
  maxTranslateX,
  pinStartY,
  scrollDistancePx,
  holdFraction,
}: {
  cardLeft: number
  cardWidth: number
  viewportWidth: number
  maxTranslateX: number
  pinStartY: number
  scrollDistancePx: number
  holdFraction: number
}): number {
  if (maxTranslateX <= 0 || scrollDistancePx <= 0) return pinStartY
  const desiredOffset = Math.min(
    maxTranslateX,
    Math.max(0, cardLeft - (viewportWidth - cardWidth) / 2)
  )
  const travelProgress = desiredOffset / maxTranslateX
  const activeBudget = Math.max(0.01, 1 - clamp01(holdFraction))
  const rawProgress = travelProgress * activeBudget
  return Math.round(pinStartY + rawProgress * scrollDistancePx)
}

function parseHexRgb(hex: string): [number, number, number] {
  const clean = hex.trim().replace(/^#/, '')
  const normalized =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean
  if (!/^[0-9a-fA-F]{6}$/.test(normalized)) {
    throw new Error(`Invalid hex color: ${hex}`)
  }
  return [
    parseInt(normalized.slice(0, 2), 16),
    parseInt(normalized.slice(2, 4), 16),
    parseInt(normalized.slice(4, 6), 16),
  ]
}

export function relativeLuminance(hex: string): number {
  const [r, g, b] = parseHexRgb(hex).map((channel) => {
    const srgb = channel / 255
    return srgb <= 0.03928 ? srgb / 12.92 : ((srgb + 0.055) / 1.055) ** 2.4
  }) as [number, number, number]
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

export function contrastRatio(hexA: string, hexB: string): number {
  const l1 = relativeLuminance(hexA)
  const l2 = relativeLuminance(hexB)
  const lighter = Math.max(l1, l2)
  const darker = Math.min(l1, l2)
  return (lighter + 0.05) / (darker + 0.05)
}
