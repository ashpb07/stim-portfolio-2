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

export interface BlueFluidPaletteConfig {
  /** Allowed hue range in degrees (strictly narrow blue window) */
  hueRange: readonly [minDeg: number, maxDeg: number]
  /** Hex/CSS string of base accent read from CSS `--accent` */
  baseCssColor: string
  shades: {
    deepNavy: RgbTuple
    accentBlue: RgbTuple
    skyBlue: RgbTuple
    nearWhiteBlue: RgbTuple
  }
}

export const DEFAULT_ACCENT_BLUE_HEX = '#0071e3'
export const BLUE_HUE_RANGE: readonly [number, number] = [205, 225]

function clamp01(v: number): number {
  return Math.min(1, Math.max(0, v))
}

export function rgbToHsl([r, g, b]: RgbTuple): [hDeg: number, s: number, l: number] {
  const max = Math.max(r, g, b)
  const min = Math.min(r, g, b)
  const l = (max + min) / 2
  const d = max - min

  if (d === 0) return [0, 0, l]

  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min)
  let h = 0
  if (max === r) h = (g - b) / d + (g < b ? 6 : 0)
  else if (max === g) h = (b - r) / d + 2
  else h = (r - g) / d + 4

  return [h * 60, s, l]
}

export function hslToRgb(hDeg: number, s: number, l: number): RgbTuple {
  const h = (((hDeg % 360) + 360) % 360) / 360
  const sat = clamp01(s)
  const light = clamp01(l)
  if (sat === 0) return [light, light, light]

  const hueToChannel = (p: number, q: number, tRaw: number): number => {
    let t = tRaw
    if (t < 0) t += 1
    if (t > 1) t -= 1
    if (t < 1 / 6) return p + (q - p) * 6 * t
    if (t < 1 / 2) return q
    if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6
    return p
  }

  const q = light < 0.5 ? light * (1 + sat) : light + sat - light * sat
  const p = 2 * light - q

  return [hueToChannel(p, q, h + 1 / 3), hueToChannel(p, q, h), hueToChannel(p, q, h - 1 / 3)]
}

export function parseCssColorToRgb(cssColor: string): RgbTuple | null {
  const trimmed = cssColor.trim()
  if (!trimmed) return null

  const hexMatch = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(trimmed)
  if (hexMatch) {
    const raw = hexMatch[1]!
    const full = raw.length === 3 ? raw.replace(/./g, (ch) => `${ch}${ch}`) : raw
    return [
      parseInt(full.slice(0, 2), 16) / 255,
      parseInt(full.slice(2, 4), 16) / 255,
      parseInt(full.slice(4, 6), 16) / 255,
    ]
  }

  const rgbMatch = /^rgba?\(\s*([\d.]+)\s*[,\s]\s*([\d.]+)\s*[,\s]\s*([\d.]+)/i.exec(trimmed)
  if (rgbMatch) {
    return [
      clamp01(Number(rgbMatch[1]) / 255),
      clamp01(Number(rgbMatch[2]) / 255),
      clamp01(Number(rgbMatch[3]) / 255),
    ]
  }

  return null
}

/**
 * Builds the 4-shade monochromatic blue palette strictly within [205°, 225°]
 * derived from the site's CSS `--accent` variable.
 */
export function createBlueFluidPalette(
  baseCssColor: string = DEFAULT_ACCENT_BLUE_HEX,
  hueRange: readonly [number, number] = BLUE_HUE_RANGE
): BlueFluidPaletteConfig {
  const parsed = parseCssColorToRgb(baseCssColor) ?? parseCssColorToRgb(DEFAULT_ACCENT_BLUE_HEX)!
  const [rawHue, rawSat, rawLight] = rgbToHsl(parsed)
  const [minHue, maxHue] = hueRange
  const baseHue = Math.min(maxHue, Math.max(minHue, rawHue))

  const accentBlue = hslToRgb(
    baseHue,
    Math.max(0.85, rawSat),
    Math.min(0.48, Math.max(0.4, rawLight))
  )
  const deepNavy = hslToRgb(Math.min(maxHue, baseHue + 7), 0.9, 0.16)
  const skyBlue = hslToRgb(Math.max(minHue, baseHue - 3), 0.92, 0.63)
  const nearWhiteBlue = hslToRgb(Math.max(minHue, baseHue - 2), 0.95, 0.92)

  return {
    hueRange,
    baseCssColor: baseCssColor.trim() || DEFAULT_ACCENT_BLUE_HEX,
    shades: {
      deepNavy,
      accentBlue,
      skyBlue,
      nearWhiteBlue,
    },
  }
}

export const DEFAULT_BLUE_PALETTE: BlueFluidPaletteConfig =
  createBlueFluidPalette(DEFAULT_ACCENT_BLUE_HEX)

/**
 * Varies lightness & saturation smoothly along the cursor path and with cursor
 * speed while keeping hue locked inside the blue palette range.
 */
export function sampleBlueDyeColor(
  pathPhase: number,
  speedFactor: number,
  palette: BlueFluidPaletteConfig = DEFAULT_BLUE_PALETTE
): RgbTuple {
  const wave = 0.5 + 0.5 * Math.sin(pathPhase * Math.PI * 2)
  const t = clamp01(wave * 0.65 + clamp01(speedFactor) * 0.35)
  const { deepNavy, accentBlue, skyBlue } = palette.shades

  if (t < 0.38) {
    const k = t / 0.38
    return [
      deepNavy[0] + (accentBlue[0] - deepNavy[0]) * k,
      deepNavy[1] + (accentBlue[1] - deepNavy[1]) * k,
      deepNavy[2] + (accentBlue[2] - deepNavy[2]) * k,
    ]
  }

  const k = (t - 0.38) / 0.62
  return [
    accentBlue[0] + (skyBlue[0] - accentBlue[0]) * k,
    accentBlue[1] + (skyBlue[1] - accentBlue[1]) * k,
    accentBlue[2] + (skyBlue[2] - accentBlue[2]) * k,
  ]
}

export interface SplatParams {
  /** Normalized Gaussian radius variance used by splat shader: (fractionOfHeight)^2 */
  gaussianRadius: number
  /** Linear fraction of heading height */
  radiusFraction: number
  /** Clamped speed ratio [0..1] */
  speedFactor: number
  /** Dye multiplier scaling cleanly with speed for longer trails without washing out */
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
    dyeGain: 0.45 + speedFactor * 0.45,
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
