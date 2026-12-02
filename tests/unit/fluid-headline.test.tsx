import { describe, expect, it, vi, afterEach } from 'vitest'
import { act, render, screen, waitFor } from '@testing-library/react'
import {
  BLUE_HUE_RANGE,
  DEFAULT_ACCENT_BLUE_HEX,
  DEFAULT_BLUE_PALETTE,
  DEFAULT_FLUID_CONFIG,
  computeAspectDimensions,
  computeSplatParams,
  createBlueFluidPalette,
  parseCssColorToRgb,
  rgbToHsl,
  sampleBlueDyeColor,
} from '@/lib/fluid/config'
import { extractHeadlineGlyphRuns, paintMaskLayoutToCanvas } from '@/lib/fluid/text-mask'
import FluidHeadline from '@/components/public/FluidHeadline'

function createMatchMediaStub(overrides: { hoverNone?: boolean; reducedMotion?: boolean } = {}) {
  return (query: string) => ({
    matches:
      (query.includes('hover: none') && Boolean(overrides.hoverNone)) ||
      (query.includes('prefers-reduced-motion: reduce') && Boolean(overrides.reducedMotion)),
    media: query,
    onchange: null,
    addListener: vi.fn(),
    removeListener: vi.fn(),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    dispatchEvent: vi.fn(() => false),
  })
}

describe('Fluid configuration and monochromatic blue palette', () => {
  it('uses expected default simulation tuning parameters', () => {
    expect(DEFAULT_FLUID_CONFIG.simResolution).toBe(128)
    expect(DEFAULT_FLUID_CONFIG.dyeResolution).toBe(512)
    expect(DEFAULT_FLUID_CONFIG.curl).toBe(35)
    expect(DEFAULT_FLUID_CONFIG.splatForce).toBe(9500)
    expect(DEFAULT_FLUID_CONFIG.velocityDissipation).toBe(0.2)
    expect(DEFAULT_FLUID_CONFIG.dyeDissipation).toBe(0.4)
    expect(DEFAULT_FLUID_CONFIG.pressure).toBe(0.8)
    expect(DEFAULT_FLUID_CONFIG.pressureIterations).toBe(20)
  })

  it('derives all blue shades from CSS --accent inside narrow 205-225 deg hue range with distinct lightness', () => {
    expect(parseCssColorToRgb(DEFAULT_ACCENT_BLUE_HEX)).not.toBeNull()
    expect(parseCssColorToRgb('rgb(0, 113, 227)')).toEqual(
      parseCssColorToRgb(DEFAULT_ACCENT_BLUE_HEX)
    )

    const palette = createBlueFluidPalette('rgb(0, 113, 227)')
    expect(palette.hueRange).toEqual(BLUE_HUE_RANGE)

    const shades = [
      palette.shades.deepNavy,
      palette.shades.accentBlue,
      palette.shades.skyBlue,
      palette.shades.nearWhiteBlue,
    ]
    const lightnesses = shades.map((rgb) => {
      const [h, , l] = rgbToHsl(rgb)
      expect(h).toBeGreaterThanOrEqual(BLUE_HUE_RANGE[0])
      expect(h).toBeLessThanOrEqual(BLUE_HUE_RANGE[1])
      expect(rgb[2]).toBeGreaterThan(rgb[1])
      expect(rgb[1]).toBeGreaterThanOrEqual(rgb[0])
      return l
    })

    // Strict lightness contrast ladder from deep navy up to near-white blue
    expect(lightnesses[0]).toBeLessThan(lightnesses[1]!)
    expect(lightnesses[1]).toBeLessThan(lightnesses[2]!)
    expect(lightnesses[2]).toBeLessThan(lightnesses[3]!)
  })

  it('varies lightness along cursor path and speed without leaving blue hue range', () => {
    const start = sampleBlueDyeColor(0, 0.2, DEFAULT_BLUE_PALETTE)
    const end = sampleBlueDyeColor(0.9999, 0.2, DEFAULT_BLUE_PALETTE)
    expect(Math.abs(start[2] - end[2])).toBeLessThan(0.01)

    let minBlue = 1
    let maxBlue = 0
    for (let i = 0; i < 20; i++) {
      for (const speed of [0, 0.5, 1]) {
        const rgb = sampleBlueDyeColor(i / 20, speed, DEFAULT_BLUE_PALETTE)
        const [h] = rgbToHsl(rgb)
        expect(h).toBeGreaterThanOrEqual(BLUE_HUE_RANGE[0])
        expect(h).toBeLessThanOrEqual(BLUE_HUE_RANGE[1])
        expect(rgb[2]).toBeGreaterThan(rgb[1])
        expect(rgb[1]).toBeGreaterThanOrEqual(rgb[0])
        minBlue = Math.min(minBlue, rgb[2])
        maxBlue = Math.max(maxBlue, rgb[2])
      }
    }
    expect(maxBlue - minBlue).toBeGreaterThan(0.35)
  })

  it('scales splat radius between min and max of height with cursor speed', () => {
    const slow = computeSplatParams(0)
    const fast = computeSplatParams(3000)
    expect(slow.radiusFraction).toBeCloseTo(DEFAULT_FLUID_CONFIG.splatRadiusMin, 4)
    expect(fast.radiusFraction).toBeCloseTo(DEFAULT_FLUID_CONFIG.splatRadiusMax, 4)
    expect(fast.gaussianRadius).toBeGreaterThan(slow.gaussianRadius)
    expect(fast.dyeGain).toBeGreaterThan(slow.dyeGain)
  })

  it('preserves heading aspect ratio when computing FBO dimensions', () => {
    const wide = computeAspectDimensions(128, 1200, 300)
    expect(wide).toEqual({ width: 512, height: 128 })

    const tall = computeAspectDimensions(128, 200, 400)
    expect(tall).toEqual({ width: 128, height: 256 })
  })
})

describe('Text mask builder', () => {
  it('extracts uppercase word runs and paints onto scaled 2D mask canvas', () => {
    const heading = document.createElement('h1')
    heading.style.fontFamily = 'Kanit, sans-serif'
    heading.style.fontWeight = '800'
    heading.style.fontSize = '120px'
    heading.style.letterSpacing = '-4.8px'
    heading.style.textTransform = 'uppercase'
    heading.textContent = 'Where Tech'
    document.body.appendChild(heading)

    vi.spyOn(heading, 'getBoundingClientRect').mockReturnValue({
      left: 100,
      top: 100,
      right: 900,
      bottom: 240,
      width: 800,
      height: 140,
      x: 100,
      y: 100,
      toJSON: () => ({}),
    })

    const origCreateRange = document.createRange.bind(document)
    let callIdx = 0
    vi.spyOn(document, 'createRange').mockImplementation(() => {
      const range = origCreateRange()
      const idx = callIdx++
      const mockRect = {
        left: idx === 0 ? 150 : 520,
        top: 110,
        right: idx === 0 ? 480 : 850,
        bottom: 230,
        width: 330,
        height: 120,
        x: idx === 0 ? 150 : 520,
        y: 110,
        toJSON: () => ({}),
      }
      range.getClientRects = () => [mockRect] as unknown as DOMRectList
      range.getBoundingClientRect = () => mockRect
      return range
    })

    const layout = extractHeadlineGlyphRuns(heading)
    expect(layout.width).toBe(800)
    expect(layout.height).toBe(140)
    expect(layout.runs.map((r) => r.text)).toEqual(['WHERE', 'TECH'])

    const fillTextSpy = vi.fn()
    const setTransformSpy = vi.fn()
    const clearRectSpy = vi.fn()
    const fakeCtx = {
      setTransform: setTransformSpy,
      clearRect: clearRectSpy,
      fillText: fillTextSpy,
      measureText: () => ({ fontBoundingBoxAscent: 96, fontBoundingBoxDescent: 24 }),
      fillStyle: '',
      font: '',
      textAlign: 'left',
      textBaseline: 'alphabetic',
      letterSpacing: '0px',
    } as unknown as CanvasRenderingContext2D

    const maskCanvas = document.createElement('canvas')
    vi.spyOn(maskCanvas, 'getContext').mockReturnValue(fakeCtx)

    const painted = paintMaskLayoutToCanvas(maskCanvas, layout, 2)
    expect(painted).toBe(true)
    expect(maskCanvas.width).toBe(1600)
    expect(maskCanvas.height).toBe(280)
    expect(setTransformSpy).toHaveBeenCalledWith(2, 0, 0, 2, 0, 0)
    expect(clearRectSpy).toHaveBeenCalledWith(0, 0, 800, 140)
    expect(fillTextSpy).toHaveBeenCalledTimes(2)
    expect(fillTextSpy.mock.calls[0]?.[0]).toBe('WHERE')
    expect(fillTextSpy.mock.calls[1]?.[0]).toBe('TECH')

    heading.remove()
  })
})

describe('FluidHeadline component', () => {
  afterEach(() => {
    vi.restoreAllMocks()
    Object.defineProperty(window, 'matchMedia', {
      writable: true,
      configurable: true,
      value: createMatchMediaStub(),
    })
  })

  it('renders heading once for screen readers and skips WebGL on reduced motion or touch-only', () => {
    Object.defineProperty(window, 'matchMedia', {
      writable: true,
      configurable: true,
      value: createMatchMediaStub({ hoverNone: true }),
    })

    const touchRender = render(<FluidHeadline lines={['Where Tech', 'Meets Creativity']} />)
    expect(screen.getByRole('heading', { level: 1 })).toHaveAccessibleName(
      'Where Tech Meets Creativity'
    )
    expect(touchRender.container.querySelector('[data-testid="hero-fluid-canvas"]')).toBeNull()
    touchRender.unmount()

    Object.defineProperty(window, 'matchMedia', {
      writable: true,
      configurable: true,
      value: createMatchMediaStub({ reducedMotion: true }),
    })

    const reducedRender = render(<FluidHeadline lines={['Where Tech', 'Meets Creativity']} />)
    expect(reducedRender.container.querySelector('[data-testid="hero-fluid-canvas"]')).toBeNull()
    reducedRender.unmount()
  })

  it('activates accessible CSS highlight fallback cleanly when WebGL is unavailable', async () => {
    const mockBox = {
      left: 50,
      top: 40,
      right: 650,
      bottom: 240,
      width: 600,
      height: 200,
      x: 50,
      y: 40,
      toJSON: () => ({}),
    }
    vi.spyOn(HTMLHeadingElement.prototype, 'getBoundingClientRect').mockReturnValue(mockBox)
    const getContextSpy = vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null)

    const { container } = render(<FluidHeadline lines={['Where Tech', 'Meets Creativity']} />)

    await waitFor(() => {
      const wrap = container.querySelector<HTMLElement>('.hero-headline-wrap')
      expect(wrap?.dataset.fluidFallback).toBe('true')
    })

    const wrap = container.querySelector<HTMLElement>('.hero-headline-wrap')!
    const fallbackOverlay = container.querySelector('.hero-fluid-css-fallback')
    expect(fallbackOverlay).toHaveAttribute('aria-hidden', 'true')

    const moveEvt = new MouseEvent('pointermove', { bubbles: true, clientX: 200, clientY: 100 })
    Object.defineProperty(moveEvt, 'pointerType', { value: 'mouse' })
    act(() => {
      wrap.dispatchEvent(moveEvt)
    })

    await waitFor(() => {
      expect(wrap.dataset.fluidActive).toBe('true')
    })
    expect(wrap.style.getPropertyValue('--fx')).toBe('150.0px')
    expect(wrap.style.getPropertyValue('--fy')).toBe('60.0px')

    wrap.dispatchEvent(new MouseEvent('pointerleave', { bubbles: true }))
    expect(wrap.dataset.fluidActive).toBeUndefined()
    expect(getContextSpy).toHaveBeenCalled()
  })
})
