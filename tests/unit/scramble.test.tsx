import { describe, expect, it, vi } from 'vitest'
import { act, fireEvent, render } from '@testing-library/react'
import {
  SCRAMBLE_CONFIG,
  computeScrambleDuration,
  createScrambleSession,
  splitGraphemes,
} from '@/lib/scramble'
import ScrambleText, { type ScrambleTextHandle } from '@/components/public/ScrambleText'
import HeroStats from '@/components/public/HeroStats'
import { createRef } from 'react'

function createSeededRandom(seed = 1337): () => number {
  let state = seed >>> 0
  return () => {
    state = (1664525 * state + 1013904223) >>> 0
    return state / 4294967296
  }
}

describe('scramble pure engine', () => {
  it('computes duration with clamp(450, 380 + 28 * characterCount, 800)', () => {
    expect(computeScrambleDuration(0)).toBe(0)
    expect(computeScrambleDuration(2)).toBe(450)
    expect(computeScrambleDuration(5)).toBe(520)
    expect(computeScrambleDuration(10)).toBe(660)
    expect(computeScrambleDuration(15)).toBe(800)
    expect(computeScrambleDuration(25)).toBe(800)
  })

  it('scrambles at t = 0 and resolves identically at t = duration', () => {
    const target = 'Projects Delivered'
    const session = createScrambleSession(target, { random: createSeededRandom(42) })

    const start = session.frameAt(0)
    expect(start.isComplete).toBe(false)
    expect(start.text).not.toBe(target)
    expect(splitGraphemes(start.text)).toHaveLength(splitGraphemes(target).length)

    const end = session.frameAt(session.durationMs)
    expect(end.isComplete).toBe(true)
    expect(end.text).toBe(target)
    expect(session.lockTimesMs[session.lockTimesMs.length - 1]).toBe(session.durationMs)
  })

  it('locks characters monotonically so locked characters never change again', () => {
    const target = '50+ Happy Clients'
    const session = createScrambleSession(target, { random: createSeededRandom(99) })
    const targetChars = splitGraphemes(target)

    const lockedAtIndex = new Array<boolean>(targetChars.length).fill(false)
    for (let t = 0; t <= session.durationMs + 50; t += 15) {
      const frame = session.frameAt(t)
      for (let i = 0; i < targetChars.length; i += 1) {
        if (lockedAtIndex[i]) {
          expect(frame.locked[i]).toBe(true)
          expect(frame.segments[i]).toBe(targetChars[i])
        } else if (frame.locked[i]) {
          lockedAtIndex[i] = true
          expect(frame.segments[i]).toBe(targetChars[i])
        } else {
          expect(frame.segments[i]).not.toBe(targetChars[i])
        }
      }
    }
  })

  it('never scrambles spaces or line breaks and preserves Unicode graphemes', () => {
    const target = '50+ Jahre\nErfahrung üöß'
    const session = createScrambleSession(target, { random: createSeededRandom(7) })
    const expectedSegments = splitGraphemes(target)

    for (let t = 0; t < session.durationMs; t += SCRAMBLE_CONFIG.charIntervalMs) {
      const frame = session.frameAt(t)
      expect(frame.segments).toHaveLength(expectedSegments.length)
      for (let i = 0; i < expectedSegments.length; i += 1) {
        if (/^\s+$/u.test(expectedSegments[i] ?? '')) {
          expect(frame.segments[i]).toBe(expectedSegments[i])
          expect(frame.locked[i]).toBe(true)
        }
      }
    }
    expect(session.frameAt(session.durationMs).text).toBe(target)
  })

  it('returns empty string for empty input and instant final text when reducedMotion is true', () => {
    const empty = createScrambleSession('', { random: createSeededRandom(1) })
    expect(empty.durationMs).toBe(0)
    expect(empty.frameAt(0).text).toBe('')
    expect(empty.frameAt(0).isComplete).toBe(true)

    const reduced = createScrambleSession('Years Experience', {
      random: createSeededRandom(1),
      reducedMotion: true,
    })
    expect(reduced.durationMs).toBe(0)
    expect(reduced.frameAt(0).text).toBe('Years Experience')
    expect(reduced.frameAt(0).isComplete).toBe(true)
  })

  it('advances deterministically with an injected fake clock', () => {
    let fakeNow = 1000
    const session = createScrambleSession('50+', {
      random: createSeededRandom(11),
      now: () => fakeNow,
      startTimeMs: 1000,
    })

    expect(session.step().isComplete).toBe(false)
    expect(session.step().text).not.toBe('50+')

    fakeNow = 1000 + session.durationMs
    const done = session.step()
    expect(done.isComplete).toBe(true)
    expect(done.text).toBe('50+')
  })
})

describe('ScrambleText and HeroStats components', () => {
  it('renders nothing for empty text and preserves accessible sr-only copy during scramble', () => {
    const { container, rerender } = render(<ScrambleText text="" />)
    expect(container.firstChild).toBeNull()

    const ref = createRef<ScrambleTextHandle>()
    rerender(<ScrambleText ref={ref} text="30+" />)

    const srOnly = container.querySelector('.sr-only')
    const visualCopy = container.querySelector('[aria-hidden="true"]')
    expect(srOnly?.textContent).toBe('30+')
    expect(visualCopy?.textContent).toBe('30+')

    act(() => {
      const started = ref.current?.play(0)
      expect(started).toBe(true)
      expect(ref.current?.play(0)).toBe(false)
    })

    expect(srOnly?.textContent).toBe('30+')
    expect(visualCopy?.textContent).not.toBe('30+')

    rerender(<ScrambleText ref={ref} text="40+" />)
    expect(container.querySelector('.sr-only')?.textContent).toBe('40+')
    expect(visualCopy?.textContent).toBe('40+')
  })

  it('handles pointer hover without restarting mid-animation in HeroStats', () => {
    vi.useFakeTimers()
    Object.defineProperty(window, 'matchMedia', {
      writable: true,
      configurable: true,
      value: (query: string) => ({
        matches: query.includes('(hover: hover)'),
        media: query,
        onchange: null,
        addListener: () => {},
        removeListener: () => {},
        addEventListener: () => {},
        removeEventListener: () => {},
        dispatchEvent: () => false,
      }),
    })

    const { container } = render(
      <HeroStats
        stats={[
          { id: '1', value: '50+', label: 'Projects Delivered' },
          { id: '2', value: '30+', label: 'Happy Clients' },
        ]}
      />
    )

    const firstStat = container.querySelector('[data-hero-stat-id="1"]')
    expect(firstStat).not.toBeNull()

    fireEvent.pointerEnter(firstStat as Element, { pointerType: 'mouse' })
    expect(firstStat?.getAttribute('data-hovered')).toBe('true')
    const srTexts = Array.from(firstStat?.querySelectorAll('.sr-only') ?? []).map(
      (n) => n.textContent
    )
    expect(srTexts).toEqual(['50+', 'Projects Delivered'])

    fireEvent.pointerLeave(firstStat as Element, { pointerType: 'mouse' })
    expect(firstStat?.getAttribute('data-hovered')).toBe('false')

    vi.useRealTimers()
  })
})
