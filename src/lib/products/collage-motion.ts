import type { PublicProductCollageItem } from '@/lib/services/public-content'

/** Pinned desktop scroll track height in vh — extended for calmer wheel travel */
export const PRODUCTS_SCROLL_TRACK_DESKTOP_VH = 320
/** Critically damped spring smoothing parameters for scroll-linked transforms */
export const PRODUCTS_SPRING = { stiffness: 105, damping: 30, mass: 0.8, restDelta: 0.0005 }
/** Smooth scale range on flank columns */
export const PRODUCTS_FLANK_SCALE_START = 0.94
/** Heading vertical entry offset (px) */
export const PRODUCTS_HEADING_OFFSET_PX = 32
/** Mobile cap on rendered photo images */
export const PRODUCTS_MOBILE_MAX_IMAGES = 8
/** Total desktop columns */
export const PRODUCTS_DESKTOP_COLUMNS = 8

export type CollageSlotKind = 'photo' | 'placeholder'

export interface CollageSlotSpec {
  id: string
  /** Column index 0..7 on desktop */
  col: number
  /** Index inside column */
  row: number
  /** Deterministic priority order when filling up to 20 project images */
  priority: number
}

export interface CollageColumnSpec {
  col: number
  role: 'flank-outer' | 'flank-inner' | 'center-mid' | 'center-deep'
  /** Column vertical offset (px) at Wall (progress = 0) and Flank (progress = 1) */
  yStartPx: number
  yEndPx: number
  /** Staggered overlapping scroll progress window */
  progressStart: number
  progressEnd: number
  /** Base stagger top padding (px) matching the center V-arch & outer flank balance */
  topOffsetPx: number
  isCenter: boolean
}

export const PRODUCTS_COLUMN_SPECS: readonly CollageColumnSpec[] = [
  {
    col: 0,
    role: 'flank-outer',
    yStartPx: 30,
    yEndPx: -44,
    progressStart: 0.0,
    progressEnd: 0.96,
    topOffsetPx: 14,
    isCenter: false,
  },
  {
    col: 1,
    role: 'flank-inner',
    yStartPx: 58,
    yEndPx: -68,
    progressStart: 0.04,
    progressEnd: 1.0,
    topOffsetPx: 96,
    isCenter: false,
  },
  {
    col: 2,
    role: 'center-mid',
    yStartPx: 14,
    yEndPx: -146,
    progressStart: 0.06,
    progressEnd: 0.86,
    topOffsetPx: 6,
    isCenter: true,
  },
  {
    col: 3,
    role: 'center-deep',
    yStartPx: 24,
    yEndPx: -176,
    progressStart: 0.1,
    progressEnd: 0.9,
    topOffsetPx: 54,
    isCenter: true,
  },
  {
    col: 4,
    role: 'center-deep',
    yStartPx: 24,
    yEndPx: -176,
    progressStart: 0.1,
    progressEnd: 0.9,
    topOffsetPx: 54,
    isCenter: true,
  },
  {
    col: 5,
    role: 'center-mid',
    yStartPx: 14,
    yEndPx: -146,
    progressStart: 0.06,
    progressEnd: 0.86,
    topOffsetPx: 6,
    isCenter: true,
  },
  {
    col: 6,
    role: 'flank-inner',
    yStartPx: 58,
    yEndPx: -68,
    progressStart: 0.04,
    progressEnd: 1.0,
    topOffsetPx: 96,
    isCenter: false,
  },
  {
    col: 7,
    role: 'flank-outer',
    yStartPx: 30,
    yEndPx: -44,
    progressStart: 0.0,
    progressEnd: 0.96,
    topOffsetPx: 14,
    isCenter: false,
  },
] as const

/**
 * Defines portrait card positions across 8 columns, prioritizing outer flank
 * upper slots + center arch hero slots for the first 20 photos while interleaving
 * soft grey-gradient placeholder blocks above and below.
 */
export const PRODUCTS_DESKTOP_SLOTS: readonly CollageSlotSpec[] = [
  // Col 0 (left outer flank)
  { id: 'c0-r0', col: 0, row: 0, priority: 0 },
  { id: 'c0-r1', col: 0, row: 1, priority: 99 },
  { id: 'c0-r2', col: 0, row: 2, priority: 4 },

  // Col 1 (left inner flank)
  { id: 'c1-r0', col: 1, row: 0, priority: 99 },
  { id: 'c1-r1', col: 1, row: 1, priority: 2 },
  { id: 'c1-r2', col: 1, row: 2, priority: 8 },
  { id: 'c1-r3', col: 1, row: 3, priority: 99 },

  // Col 2 (center-left wall)
  { id: 'c2-r0', col: 2, row: 0, priority: 10 },
  { id: 'c2-r1', col: 2, row: 1, priority: 99 },
  { id: 'c2-r2', col: 2, row: 2, priority: 14 },

  // Col 3 (inner center-left arch)
  { id: 'c3-r0', col: 3, row: 0, priority: 6 },
  { id: 'c3-r1', col: 3, row: 1, priority: 99 },
  { id: 'c3-r2', col: 3, row: 2, priority: 16 },

  // Col 4 (inner center-right arch)
  { id: 'c4-r0', col: 4, row: 0, priority: 7 },
  { id: 'c4-r1', col: 4, row: 1, priority: 99 },
  { id: 'c4-r2', col: 4, row: 2, priority: 17 },

  // Col 5 (center-right wall)
  { id: 'c5-r0', col: 5, row: 0, priority: 11 },
  { id: 'c5-r1', col: 5, row: 1, priority: 99 },
  { id: 'c5-r2', col: 5, row: 2, priority: 15 },

  // Col 6 (right inner flank)
  { id: 'c6-r0', col: 6, row: 0, priority: 99 },
  { id: 'c6-r1', col: 6, row: 1, priority: 3 },
  { id: 'c6-r2', col: 6, row: 2, priority: 9 },
  { id: 'c6-r3', col: 6, row: 3, priority: 99 },

  // Col 7 (right outer flank)
  { id: 'c7-r0', col: 7, row: 0, priority: 1 },
  { id: 'c7-r1', col: 7, row: 1, priority: 99 },
  { id: 'c7-r2', col: 7, row: 2, priority: 5 },

  // Secondary outer flank slots for 13–20 image collections
  { id: 'c0-r3', col: 0, row: 3, priority: 12 },
  { id: 'c7-r3', col: 7, row: 3, priority: 13 },
  { id: 'c2-r3', col: 2, row: 3, priority: 18 },
  { id: 'c5-r3', col: 5, row: 3, priority: 19 },
] as const

export interface ResolvedCollageSlot extends CollageSlotSpec {
  item: PublicProductCollageItem | null
}

/**
 * Deterministically assigns up to 20 project images into collage slots without
 * ever repeating or inventing images; unfilled slots become grey placeholders.
 */
export function assignCollageSlots(
  items: readonly PublicProductCollageItem[]
): ResolvedCollageSlot[] {
  const orderedPriorityIds = [...PRODUCTS_DESKTOP_SLOTS]
    .filter((s) => s.priority < 20)
    .sort((a, b) => a.priority - b.priority)
    .map((s) => s.id)

  const assignedBySlotId = new Map<string, PublicProductCollageItem>()
  const limit = Math.min(20, items.length, orderedPriorityIds.length)
  for (let i = 0; i < limit; i++) {
    assignedBySlotId.set(orderedPriorityIds[i]!, items[i]!)
  }

  return PRODUCTS_DESKTOP_SLOTS.map((slot) => ({
    ...slot,
    item: assignedBySlotId.get(slot.id) ?? null,
  }))
}

export function clamp01(value: number): number {
  return Math.max(0, Math.min(1, value))
}

/**
 * C2-continuous quintic smootherstep (6t^5 - 15t^4 + 10t^3):
 * starts and finishes with zero velocity and zero acceleration, removing curve kinks.
 */
export function smootherstep(t: number): number {
  const u = clamp01(t)
  return u * u * u * (u * (6 * u - 15) + 10)
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t
}

/**
 * Pure scroll-progress -> stage transform calculation mirroring the continuous
 * Wall -> Flank transition (progress 0..1) for deterministic testing and parity.
 */
export function evaluateCollageStageState(rawProgress: number): {
  centerOpacity: number
  headingY: number
  flankScale: number
  columnY: number[]
} {
  const p = clamp01(rawProgress)

  // Center wall fades along an extended eased curve between 0.10 and 0.78
  const centerFadeT = smootherstep((p - 0.1) / (0.78 - 0.1))
  const centerOpacity = lerp(1, 0, centerFadeT)

  // Heading rises gently from +32px to centered Flank state (0px)
  const headingT = smootherstep((p - 0.04) / (0.72 - 0.04))
  const headingY = lerp(PRODUCTS_HEADING_OFFSET_PX, 0, headingT)

  // Outer flanks scale smoothly forward from 0.94 -> 1.00 across overlapping track
  const settleT = smootherstep(p / 0.92)
  const flankScale = lerp(PRODUCTS_FLANK_SCALE_START, 1, settleT)

  // Overlapping staggered columns transition with zero start/end velocity
  const columnY = PRODUCTS_COLUMN_SPECS.map((col) => {
    const span = Math.max(0.01, col.progressEnd - col.progressStart)
    const colT = smootherstep((p - col.progressStart) / span)
    return lerp(col.yStartPx, col.yEndPx, colT)
  })

  return {
    centerOpacity,
    headingY,
    flankScale,
    columnY,
  }
}
