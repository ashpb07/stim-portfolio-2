import type { PublicProductCollageItem } from '@/lib/services/public-content'

/** Pinned desktop scroll track height in vh (250–300vh range) — tunable */
export const PRODUCTS_SCROLL_TRACK_DESKTOP_VH = 270
/** Spring smoothing parameters for scroll-linked transforms — tunable */
export const PRODUCTS_SPRING = { stiffness: 100, damping: 28, mass: 0.55, restDelta: 0.0005 }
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
  /** Slight initial tilt in degrees that settles to 0 in flank state */
  initialTiltDeg: number
}

export interface CollageColumnSpec {
  col: number
  role: 'flank-outer' | 'flank-inner' | 'center-mid' | 'center-deep'
  /** Column vertical offset (px) at Wall (progress = 0) and Flank (progress = 1) */
  yStartPx: number
  yEndPx: number
  /** Base stagger top padding (px) matching the center V-arch & outer flank balance */
  topOffsetPx: number
  isCenter: boolean
}

export const PRODUCTS_COLUMN_SPECS: readonly CollageColumnSpec[] = [
  { col: 0, role: 'flank-outer', yStartPx: 44, yEndPx: -56, topOffsetPx: 14, isCenter: false },
  { col: 1, role: 'flank-inner', yStartPx: 88, yEndPx: -96, topOffsetPx: 96, isCenter: false },
  { col: 2, role: 'center-mid', yStartPx: 12, yEndPx: -230, topOffsetPx: 6, isCenter: true },
  { col: 3, role: 'center-deep', yStartPx: 26, yEndPx: -270, topOffsetPx: 54, isCenter: true },
  { col: 4, role: 'center-deep', yStartPx: 26, yEndPx: -270, topOffsetPx: 54, isCenter: true },
  { col: 5, role: 'center-mid', yStartPx: 12, yEndPx: -230, topOffsetPx: 6, isCenter: true },
  { col: 6, role: 'flank-inner', yStartPx: 88, yEndPx: -96, topOffsetPx: 96, isCenter: false },
  { col: 7, role: 'flank-outer', yStartPx: 44, yEndPx: -56, topOffsetPx: 14, isCenter: false },
] as const

/**
 * Defines 28 portrait card positions across 8 columns, prioritizing outer flank
 * upper slots + center arch hero slots for the first 20 photos while interleaving
 * soft grey-gradient placeholder blocks above and below.
 */
export const PRODUCTS_DESKTOP_SLOTS: readonly CollageSlotSpec[] = [
  // Col 0 (left outer flank)
  { id: 'c0-r0', col: 0, row: 0, priority: 0, initialTiltDeg: -3.5 },
  { id: 'c0-r1', col: 0, row: 1, priority: 99, initialTiltDeg: 0 }, // interleaved placeholder
  { id: 'c0-r2', col: 0, row: 2, priority: 4, initialTiltDeg: 3 },

  // Col 1 (left inner flank)
  { id: 'c1-r0', col: 1, row: 0, priority: 99, initialTiltDeg: 0 }, // top placeholder
  { id: 'c1-r1', col: 1, row: 1, priority: 2, initialTiltDeg: 4 },
  { id: 'c1-r2', col: 1, row: 2, priority: 8, initialTiltDeg: -3 },
  { id: 'c1-r3', col: 1, row: 3, priority: 99, initialTiltDeg: 0 },

  // Col 2 (center-left wall)
  { id: 'c2-r0', col: 2, row: 0, priority: 10, initialTiltDeg: -2.5 },
  { id: 'c2-r1', col: 2, row: 1, priority: 99, initialTiltDeg: 0 },
  { id: 'c2-r2', col: 2, row: 2, priority: 14, initialTiltDeg: 2 },

  // Col 3 (inner center-left arch)
  { id: 'c3-r0', col: 3, row: 0, priority: 6, initialTiltDeg: 2.5 },
  { id: 'c3-r1', col: 3, row: 1, priority: 99, initialTiltDeg: 0 },
  { id: 'c3-r2', col: 3, row: 2, priority: 16, initialTiltDeg: -2 },

  // Col 4 (inner center-right arch)
  { id: 'c4-r0', col: 4, row: 0, priority: 7, initialTiltDeg: -2.5 },
  { id: 'c4-r1', col: 4, row: 1, priority: 99, initialTiltDeg: 0 },
  { id: 'c4-r2', col: 4, row: 2, priority: 17, initialTiltDeg: 2 },

  // Col 5 (center-right wall)
  { id: 'c5-r0', col: 5, row: 0, priority: 11, initialTiltDeg: 2.5 },
  { id: 'c5-r1', col: 5, row: 1, priority: 99, initialTiltDeg: 0 },
  { id: 'c5-r2', col: 5, row: 2, priority: 15, initialTiltDeg: -2 },

  // Col 6 (right inner flank)
  { id: 'c6-r0', col: 6, row: 0, priority: 99, initialTiltDeg: 0 }, // top placeholder
  { id: 'c6-r1', col: 6, row: 1, priority: 3, initialTiltDeg: -4 },
  { id: 'c6-r2', col: 6, row: 2, priority: 9, initialTiltDeg: 3 },
  { id: 'c6-r3', col: 6, row: 3, priority: 99, initialTiltDeg: 0 },

  // Col 7 (right outer flank)
  { id: 'c7-r0', col: 7, row: 0, priority: 1, initialTiltDeg: 3.5 },
  { id: 'c7-r1', col: 7, row: 1, priority: 99, initialTiltDeg: 0 }, // interleaved placeholder
  { id: 'c7-r2', col: 7, row: 2, priority: 5, initialTiltDeg: -3 },

  // Secondary outer flank slots for 13–20 image collections
  { id: 'c0-r3', col: 0, row: 3, priority: 12, initialTiltDeg: -2.5 },
  { id: 'c7-r3', col: 7, row: 3, priority: 13, initialTiltDeg: 2.5 },
  { id: 'c2-r3', col: 2, row: 3, priority: 18, initialTiltDeg: 1.5 },
  { id: 'c5-r3', col: 5, row: 3, priority: 19, initialTiltDeg: -1.5 },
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

function clamp01(value: number): number {
  return Math.max(0, Math.min(1, value))
}

function easeOutCubic(t: number): number {
  const u = clamp01(t)
  return 1 - Math.pow(1 - u, 3)
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t
}

/**
 * Pure scroll-progress -> stage transform calculation mirroring the frame-by-frame
 * Wall -> Flank transition (progress 0..1) for deterministic testing and parity.
 */
export function evaluateCollageStageState(rawProgress: number): {
  centerOpacity: number
  headingY: number
  flankScale: number
  columnY: number[]
} {
  const p = clamp01(rawProgress)
  // Center wall fades and drifts upward between progress 0.16 and 0.62
  const centerFadeT = clamp01((p - 0.16) / (0.62 - 0.16))
  const centerOpacity = lerp(1, 0, easeOutCubic(centerFadeT))

  // Heading rises from sitting lower in Wall state (+38px) to centered Flank state (0px)
  const headingT = easeOutCubic(clamp01((p - 0.1) / 0.5))
  const headingY = lerp(38, 0, headingT)

  // Cards ease from scale 0.90 -> 1.00 and settle smoothly at the end
  const settleT = easeOutCubic(clamp01(p / 0.88))
  const flankScale = lerp(0.9, 1, settleT)

  const columnY = PRODUCTS_COLUMN_SPECS.map((col) => {
    const colT = col.isCenter
      ? easeOutCubic(clamp01((p - 0.08) / 0.65))
      : easeOutCubic(clamp01(p / 0.92))
    return lerp(col.yStartPx, col.yEndPx, colT)
  })

  return {
    centerOpacity,
    headingY,
    flankScale,
    columnY,
  }
}
