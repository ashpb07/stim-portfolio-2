import { describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import {
  alignNumberSlots,
  getNumberRollTotalDurationMs,
  hasNumericDigits,
  splitNumberGraphemes,
} from '@/lib/rolling-number'
import RollingNumber from '@/components/public/RollingNumber'
import HeroStats from '@/components/public/HeroStats'

describe('shared rolling-number pure logic', () => {
  const toToken = (s: ReturnType<typeof alignNumberSlots>[number]) =>
    s.kind === 'digit'
      ? `D:${s.digit}@${s.rollOrderFromRight}`
      : s.kind === 'static'
        ? `S:${s.value}`
        : `X:${s.digit}`

  it('splits prefix, infix, and suffix stat strings into digit reels and static slots', () => {
    // Suffix: "50+"
    const fiftySlots = alignNumberSlots(null, '50+', 'reveal')
    expect(fiftySlots.map(toToken)).toEqual(['D:5@1', 'D:0@0', 'S:+'])

    // Single digit with suffix: "5+"
    const fiveSlots = alignNumberSlots(null, '5+', 'reveal')
    expect(fiveSlots.map(toToken)).toEqual(['D:5@0', 'S:+'])

    // Infix slash: "24/7" -> digits 2, 4, 7 roll right-to-left, "/" stays static
    const alwaysOn = alignNumberSlots(null, '24/7', 'reveal')
    expect(alwaysOn.map(toToken)).toEqual(['D:2@2', 'D:4@1', 'S:/', 'D:7@0'])

    // Decimal + suffix: "1.5k" and prefix+suffix: "~99%"
    const compact = alignNumberSlots(null, '1.5k', 'reveal')
    expect(compact.filter((s) => s.kind === 'digit')).toHaveLength(2)
    expect(
      compact.filter((s) => s.kind === 'static').map((s) => s.kind === 'static' && s.value)
    ).toEqual(['.', 'k'])

    const prefixed = alignNumberSlots(null, '~99%', 'reveal')
    expect(
      prefixed.filter((s) => s.kind === 'static').map((s) => s.kind === 'static' && s.value)
    ).toEqual(['~', '%'])
  })

  it('handles empty and non-numeric strings as non-rolling', () => {
    expect(splitNumberGraphemes('')).toEqual([])
    expect(hasNumericDigits('')).toBe(false)
    expect(hasNumericDigits('Custom')).toBe(false)
    expect(hasNumericDigits('N/A')).toBe(false)
    expect(hasNumericDigits('24/7')).toBe(true)

    const emptySlots = alignNumberSlots(null, '', 'reveal')
    expect(emptySlots).toEqual([])
    expect(getNumberRollTotalDurationMs(emptySlots)).toBe(0)

    const customSlots = alignNumberSlots(null, 'Custom', 'reveal')
    expect(customSlots.every((s) => s.kind === 'static')).toBe(true)
    expect(getNumberRollTotalDurationMs(customSlots)).toBe(0)
  })
})

describe('RollingNumber and HeroStats integration', () => {
  it('renders SSR static value cleanly with optional aria-live suppression for hero stats', () => {
    const { container, rerender } = render(<RollingNumber value="50+" announceLive="off" />)
    const sr = container.querySelector('.sr-only')
    const visual = container.querySelector('[aria-hidden="true"]')

    expect(sr).toHaveTextContent('50+')
    expect(sr).not.toHaveAttribute('aria-live')
    expect(visual).toHaveTextContent('50+')
    expect(container.querySelectorAll('.rolling-number-slot')).toHaveLength(0)

    rerender(<RollingNumber value="$1,499" announceLive="polite" />)
    expect(container.querySelector('.sr-only')).toHaveAttribute('aria-live', 'polite')
  })

  it('renders HeroStats numbers without aria-live and renders labels as plain static text', () => {
    const { container } = render(
      <HeroStats
        stats={[
          { id: 's1', value: '50+', label: 'Projects Delivered' },
          { id: 's2', value: '24/7', label: 'Happy Clients' },
        ]}
      />
    )

    const items = container.querySelectorAll('.hero-stat-item')
    expect(items).toHaveLength(2)

    expect(screen.getAllByText('50+')).toHaveLength(2) // sr-only + aria-hidden
    expect(screen.getAllByText('24/7')).toHaveLength(2)

    const valueSr = items[0]?.querySelector('.hero-stat-value .sr-only')
    expect(valueSr).toHaveTextContent('50+')
    expect(valueSr).not.toHaveAttribute('aria-live')

    const labelEl = items[0]?.querySelector('.hero-stat-label')
    expect(labelEl).toHaveTextContent('Projects Delivered')
    expect(labelEl?.children).toHaveLength(0)
    expect(labelEl?.querySelector('[aria-hidden], .sr-only')).toBeNull()
  })
})
