export interface FluidSimulationConfig {
  simResolution: number
  dyeResolution: number
  curl: number
  splatRadiusMin: number
  splatRadiusMax: number
  splatForce: number
  velocityDissipation: number
  dyeDissipation: number
  pressure: number
  pressureIterations: number
  maxDpr: number
  fpsScaleDownThreshold: number
  idleThreshold: number
}

export const DEFAULT_FLUID_CONFIG: FluidSimulationConfig = {
  simResolution: 128,
  dyeResolution: 512,
  curl: 35,
  splatRadiusMin: 0.28,
  splatRadiusMax: 0.42,
  splatForce: 9500,
  velocityDissipation: 0.2,
  dyeDissipation: 0.4,
  pressure: 0.8,
  pressureIterations: 20,
  maxDpr: 2,
  fpsScaleDownThreshold: 45,
  idleThreshold: 0.012,
}

export type RgbTuple = [number, number, number]

/**
 * Curated closed-loop pastel holographic palette:
 * Hot pink -> Peach -> Mint/Lime-yellow -> Aqua -> Lavender/Violet -> Hot pink.
 * Adjacent stops keep high luminance and avoid muddy brown transitions.
 */
const HOLOGRAPHIC_STOPS: readonly RgbTuple[] = [
  [1.0, 0.44, 0.74], // Hot pink
  [1.0, 0.71, 0.54], // Peach
  [0.77, 0.97, 0.58], // Mint / lime-yellow
  [0.44, 0.93, 0.88], // Aqua
  [0.74, 0.58, 1.0], // Lavender / violet
]

export function sampleHolographicColor(phase: number): RgbTuple {
  const normalized = ((phase % 1) + 1) % 1
  const scaled = normalized * HOLOGRAPHIC_STOPS.length
  const idx = Math.floor(scaled) % HOLOGRAPHIC_STOPS.length
  const nextIdx = (idx + 1) % HOLOGRAPHIC_STOPS.length
  const t = scaled - Math.floor(scaled)
  // Smoothstep blend between stops so color transitions never flash abruptly
  const smooth = t * t * (3 - 2 * t)

  const a = HOLOGRAPHIC_STOPS[idx]!
  const b = HOLOGRAPHIC_STOPS[nextIdx]!

  return [
    a[0] + (b[0] - a[0]) * smooth,
    a[1] + (b[1] - a[1]) * smooth,
    a[2] + (b[2] - a[2]) * smooth,
  ]
}

export interface SplatParams {
  /** Normalized Gaussian radius variance used by splat shader: (fractionOfHeight)^2 */
  gaussianRadius: number
  /** Linear fraction of heading height (0.25..0.35) */
  radiusFraction: number
  /** Clamped speed ratio [0..1] */
  speedFactor: number
  /** Dye multiplier scaling cleanly with speed for longer bright trails */
  dyeGain: number
}

export function computeSplatParams(
  speedPxPerSec: number,
  config: FluidSimulationConfig = DEFAULT_FLUID_CONFIG
): SplatParams {
  const clampedSpeed = Math.max(0, speedPxPerSec)
  const speedFactor = Math.min(1, clampedSpeed / 2200)
  const radiusFraction =
    config.splatRadiusMin + (config.splatRadiusMax - config.splatRadiusMin) * speedFactor
  return {
    radiusFraction,
    gaussianRadius: radiusFraction * radiusFraction,
    speedFactor,
    dyeGain: 0.42 + speedFactor * 0.45,
  }
}

export function computeAspectDimensions(
  baseResolution: number,
  width: number,
  height: number
): { width: number; height: number } {
  const safeW = Math.max(1, width)
  const safeH = Math.max(1, height)
  const aspect = safeW / safeH
  if (aspect >= 1) {
    return {
      width: Math.max(1, Math.round(baseResolution * aspect)),
      height: Math.max(1, Math.round(baseResolution)),
    }
  }
  return {
    width: Math.max(1, Math.round(baseResolution)),
    height: Math.max(1, Math.round(baseResolution / aspect)),
  }
}
