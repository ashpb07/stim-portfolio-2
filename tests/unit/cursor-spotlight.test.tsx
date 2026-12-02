import { describe, expect, it, vi, afterEach } from 'vitest'
import { render, screen, act } from '@testing-library/react'
import CursorSpotlightText from '@/components/public/CursorSpotlightText'

function dispatchPointerEvent(
  target: HTMLElement,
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

describe('CursorSpotlightText', () => {
  afterEach(() => {
    vi.restoreAllMocks()
    Object.defineProperty(window, 'matchMedia', {
      writable: true,
      configurable: true,
      value: createMatchMediaStub(),
    })
  })

  it('exposes headline text once to screen readers and hides decorative overlay copy', () => {
    const { container } = render(
      <CursorSpotlightText as="h1" lines={['Where Tech', 'Meets Creativity']} />
    )

    const heading = screen.getByRole('heading', { level: 1 })
    expect(heading).toHaveAccessibleName('Where Tech Meets Creativity')

    const overlay = container.querySelector('.hero-spotlight-overlay')
    expect(overlay).not.toBeNull()
    expect(overlay).toHaveAttribute('aria-hidden', 'true')
    expect(overlay).toHaveTextContent('Where Tech Meets Creativity')
  })

  it('updates --mx and --my inside requestAnimationFrame without re-rendering and clears on leave', () => {
    let rafQueue: Array<{ id: number; cb: FrameRequestCallback }> = []
    let nextId = 1

    vi.spyOn(window, 'requestAnimationFrame').mockImplementation((cb) => {
      const id = nextId++
      rafQueue.push({ id, cb })
      return id
    })
    vi.spyOn(window, 'cancelAnimationFrame').mockImplementation((id) => {
      rafQueue = rafQueue.filter((item) => item.id !== id)
    })

    let renderCount = 0
    function Harness() {
      renderCount += 1
      return (
        <CursorSpotlightText
          as="h1"
          lines={['Where Tech', 'Meets Creativity']}
          className="display"
        />
      )
    }

    render(<Harness />)
    expect(renderCount).toBe(1)

    const heading = screen.getByRole('heading', { level: 1 })
    vi.spyOn(heading, 'getBoundingClientRect').mockReturnValue({
      left: 100,
      top: 50,
      right: 700,
      bottom: 250,
      width: 600,
      height: 200,
      x: 100,
      y: 50,
      toJSON: () => ({}),
    })

    // Multiple pointer moves before next frame coalesce into a single rAF callback
    dispatchPointerEvent(heading, 'pointermove', { x: 160, y: 90, pointerType: 'mouse' })
    dispatchPointerEvent(heading, 'pointermove', { x: 250, y: 120, pointerType: 'mouse' })
    expect(rafQueue).toHaveLength(1)
    expect(heading.style.getPropertyValue('--mx')).toBe('')

    act(() => {
      const frame = rafQueue.shift()
      frame?.cb(16)
    })

    expect(heading.style.getPropertyValue('--mx')).toBe('150.0px')
    expect(heading.style.getPropertyValue('--my')).toBe('70.0px')
    expect(heading.getAttribute('data-spotlight-active')).toBe('true')
    expect(renderCount).toBe(1)

    dispatchPointerEvent(heading, 'pointerleave')
    expect(heading.getAttribute('data-spotlight-active')).toBeNull()
    expect(renderCount).toBe(1)
  })

  it('disables spotlight for touch-only devices, touch events, and prefers-reduced-motion', () => {
    const rafSpy = vi.spyOn(window, 'requestAnimationFrame')

    Object.defineProperty(window, 'matchMedia', {
      writable: true,
      configurable: true,
      value: createMatchMediaStub({ hoverNone: true }),
    })

    const first = render(<CursorSpotlightText as="h1" lines={['Where Tech', 'Meets Creativity']} />)
    const headingTouch = screen.getByRole('heading', { level: 1 })
    dispatchPointerEvent(headingTouch, 'pointermove', { x: 200, y: 100, pointerType: 'mouse' })
    expect(rafSpy).not.toHaveBeenCalled()
    first.unmount()

    Object.defineProperty(window, 'matchMedia', {
      writable: true,
      configurable: true,
      value: createMatchMediaStub({ reducedMotion: true }),
    })
    const second = render(
      <CursorSpotlightText as="h1" lines={['Where Tech', 'Meets Creativity']} />
    )
    const headingReduced = screen.getByRole('heading', { level: 1 })
    dispatchPointerEvent(headingReduced, 'pointermove', { x: 200, y: 100, pointerType: 'mouse' })
    expect(rafSpy).not.toHaveBeenCalled()
    second.unmount()

    // Even when hover is supported, touch pointerType events are ignored
    Object.defineProperty(window, 'matchMedia', {
      writable: true,
      configurable: true,
      value: createMatchMediaStub(),
    })
    render(<CursorSpotlightText as="h1" lines={['Where Tech']} />)
    const headingHybrid = screen.getByRole('heading', { level: 1 })
    dispatchPointerEvent(headingHybrid, 'pointermove', { x: 180, y: 90, pointerType: 'touch' })
    expect(rafSpy).not.toHaveBeenCalled()
  })

  it('removes pointer listeners and cancels pending frames on unmount', () => {
    const cancelSpy = vi.spyOn(window, 'cancelAnimationFrame')
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation(() => 42)

    const { unmount } = render(
      <CursorSpotlightText as="h1" lines={['Where Tech', 'Meets Creativity']} />
    )
    const heading = screen.getByRole('heading', { level: 1 })
    const removeSpy = vi.spyOn(heading, 'removeEventListener')

    dispatchPointerEvent(heading, 'pointermove', { x: 200, y: 100, pointerType: 'mouse' })
    unmount()

    expect(cancelSpy).toHaveBeenCalledWith(42)
    expect(removeSpy).toHaveBeenCalledWith('pointermove', expect.any(Function))
    expect(removeSpy).toHaveBeenCalledWith('pointerleave', expect.any(Function))
    expect(removeSpy).toHaveBeenCalledWith('pointercancel', expect.any(Function))
  })
})
