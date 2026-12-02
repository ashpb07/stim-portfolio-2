import { describe, expect, it, vi, afterEach } from 'vitest'
import { render, screen, act } from '@testing-library/react'
import WaterLetterText from '@/components/public/WaterLetterText'

function dispatchPointer(
  target: Element,
  type: 'pointermove' | 'pointerleave' | 'pointercancel',
  coords?: { x: number; y: number; pointerType?: string }
) {
  const evt = new MouseEvent(type, {
    bubbles: true,
    clientX: coords?.x ?? 0,
    clientY: coords?.y ?? 0,
  })
  if (coords?.pointerType !== undefined) {
    Object.defineProperty(evt, 'pointerType', { value: coords.pointerType })
  }
  target.dispatchEvent(evt)
}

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

describe('WaterLetterText', () => {
  afterEach(() => {
    vi.restoreAllMocks()
    Object.defineProperty(window, 'matchMedia', {
      writable: true,
      configurable: true,
      value: createMatchMediaStub(),
    })
  })

  it('exposes headline once to screen readers, keeps SVG filter hidden, and excludes spaces', () => {
    const { container } = render(
      <WaterLetterText as="h1" lines={['Where Tech', 'Meets Creativity']} />
    )

    const heading = screen.getByRole('heading', { level: 1 })
    expect(heading).toHaveAccessibleName('Where Tech Meets Creativity')

    const svg = container.querySelector('svg')
    expect(svg).toHaveAttribute('aria-hidden', 'true')
    const filter = container.querySelector('filter')
    expect(filter).not.toBeNull()
    expect(filter?.querySelector('feTurbulence')).not.toBeNull()
    expect(filter?.querySelector('feDisplacementMap')).not.toBeNull()
    expect(filter?.querySelector('feSpecularLighting')).not.toBeNull()
    expect(heading.style.getPropertyValue('--water-filter')).toBe(`url(#${filter?.id})`)

    const overlay = container.querySelector('.hero-water-overlay')
    expect(overlay).toHaveAttribute('aria-hidden', 'true')

    // Spaces are excluded: 24 non-whitespace letters in "Where Tech" (9) + "Meets Creativity" (15)
    expect(container.querySelectorAll('[data-char-index]')).toHaveLength(24)
    expect(container.querySelectorAll('[data-water-index]')).toHaveLength(24)
  })

  it('lights only the hovered letter, animates turbulence only while lit, and never re-renders', () => {
    let rafQueue: Array<{ id: number; cb: FrameRequestCallback }> = []
    let nextId = 1

    vi.spyOn(window, 'requestAnimationFrame').mockImplementation((cb) => {
      const id = nextId++
      rafQueue.push({ id, cb })
      return id
    })
    const cancelSpy = vi.spyOn(window, 'cancelAnimationFrame').mockImplementation((id) => {
      rafQueue = rafQueue.filter((item) => item.id !== id)
    })

    let renderCount = 0
    function Harness() {
      renderCount += 1
      return <WaterLetterText as="h1" lines={['Where Tech', 'Meets Creativity']} />
    }

    const { container } = render(<Harness />)
    expect(renderCount).toBe(1)

    const heading = screen.getByRole('heading', { level: 1 })
    const firstBaseChar = container.querySelector<HTMLElement>('[data-char-index="0"]')!
    const sixthBaseChar = container.querySelector<HTMLElement>('[data-char-index="5"]')!
    const turbulence = container.querySelector('feTurbulence')!

    vi.spyOn(firstBaseChar, 'getBoundingClientRect').mockReturnValue({
      left: 100,
      top: 50,
      right: 160,
      bottom: 150,
      width: 60,
      height: 100,
      x: 100,
      y: 50,
      toJSON: () => ({}),
    })

    dispatchPointer(firstBaseChar, 'pointermove', { x: 120, y: 80, pointerType: 'mouse' })

    const litOverlaysAfterFirst = container.querySelectorAll<HTMLElement>(
      '[data-water-index][data-lit="true"]'
    )
    expect(litOverlaysAfterFirst).toHaveLength(1)
    expect(litOverlaysAfterFirst[0]?.getAttribute('data-water-index')).toBe('0')
    expect(litOverlaysAfterFirst[0]?.style.getPropertyValue('--lx')).toBe('20.0px')
    expect(litOverlaysAfterFirst[0]?.style.getPropertyValue('--ly')).toBe('30.0px')
    expect(rafQueue).toHaveLength(1)

    const initialBf = turbulence.getAttribute('baseFrequency')
    act(() => {
      rafQueue.shift()?.cb(16)
    })
    act(() => {
      rafQueue.shift()?.cb(240)
    })
    expect(turbulence.getAttribute('baseFrequency')).not.toBe(initialBf)

    // Move to letter index 5 -> old letter un-lits, only index 5 stays lit
    dispatchPointer(sixthBaseChar, 'pointermove', { x: 320, y: 80, pointerType: 'mouse' })
    const litOverlaysAfterSecond = container.querySelectorAll('[data-water-index][data-lit="true"]')
    expect(litOverlaysAfterSecond).toHaveLength(1)
    expect(litOverlaysAfterSecond[0]?.getAttribute('data-water-index')).toBe('5')

    // Move onto gap/root with no char rect under pointer -> un-lits and stops rAF loop
    dispatchPointer(heading, 'pointermove', { x: 0, y: 0, pointerType: 'mouse' })
    expect(container.querySelectorAll('[data-water-index][data-lit="true"]')).toHaveLength(0)
    expect(cancelSpy).toHaveBeenCalled()
    expect(rafQueue).toHaveLength(0)
    expect(renderCount).toBe(1)
  })

  it('disables hover on touch-only devices and uses static non-animated fill on reduced motion', () => {
    const rafSpy = vi.spyOn(window, 'requestAnimationFrame')

    Object.defineProperty(window, 'matchMedia', {
      writable: true,
      configurable: true,
      value: createMatchMediaStub({ hoverNone: true }),
    })

    const touchRender = render(<WaterLetterText as="h1" lines={['Where Tech']} />)
    const charOnTouch = touchRender.container.querySelector('[data-char-index="0"]')!
    dispatchPointer(charOnTouch, 'pointermove', { x: 120, y: 80, pointerType: 'mouse' })
    expect(touchRender.container.querySelectorAll('[data-lit="true"]')).toHaveLength(0)
    expect(rafSpy).not.toHaveBeenCalled()
    touchRender.unmount()

    Object.defineProperty(window, 'matchMedia', {
      writable: true,
      configurable: true,
      value: createMatchMediaStub({ reducedMotion: true }),
    })

    const reducedRender = render(<WaterLetterText as="h1" lines={['Where Tech']} />)
    const charOnReduced = reducedRender.container.querySelector('[data-char-index="1"]')!
    dispatchPointer(charOnReduced, 'pointermove', { x: 140, y: 80, pointerType: 'mouse' })
    const litReduced = reducedRender.container.querySelectorAll(
      '[data-water-index][data-lit="true"]'
    )
    expect(litReduced).toHaveLength(1)
    expect(litReduced[0]?.getAttribute('data-water-index')).toBe('1')
    expect(rafSpy).not.toHaveBeenCalled()
    reducedRender.unmount()
  })

  it('removes listeners and stops rAF on unmount', () => {
    const cancelSpy = vi.spyOn(window, 'cancelAnimationFrame')
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation(() => 77)

    const { container, unmount } = render(<WaterLetterText as="h1" lines={['Where Tech']} />)
    const heading = screen.getByRole('heading', { level: 1 })
    const removeSpy = vi.spyOn(heading, 'removeEventListener')
    const charEl = container.querySelector('[data-char-index="0"]')!

    dispatchPointer(charEl, 'pointermove', { x: 120, y: 80, pointerType: 'mouse' })
    unmount()

    expect(cancelSpy).toHaveBeenCalledWith(77)
    expect(removeSpy).toHaveBeenCalledWith('pointermove', expect.any(Function))
    expect(removeSpy).toHaveBeenCalledWith('pointerleave', expect.any(Function))
    expect(removeSpy).toHaveBeenCalledWith('pointercancel', expect.any(Function))
  })
})
