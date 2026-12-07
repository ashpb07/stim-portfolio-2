import { describe, expect, it } from 'vitest'
import { act, render, screen } from '@testing-library/react'
import { motionValue } from 'framer-motion'
import ProcessTimeline, {
  computeGroupWindows,
  computeProcessGridMeta,
  formatProcessHeading,
  formatStepTitleWithIcon,
  formatWeekRange,
} from '@/sections/ProcessTimeline'
import { buildConnectorPath } from '@/lib/process/timeline-geometry'
import ScrollRevealText, {
  DIM_OPACITY,
  WORD_OVERLAP,
  computeWordRanges,
  parseScrollRevealText,
} from '@/components/ui/ScrollRevealText'
import { INLINE_REVEAL_ICONS } from '@/components/ui/inline-icons'
import { processStepInputSchema } from '@/lib/validation/cms'
import type { PublicProcessStep } from '@/lib/services/public-content'

function readCssColorAlpha(colorStr: string): number {
  const rgba = colorStr.match(/rgba\([^,]+,[^,]+,[^,]+,\s*([0-9.]+)\)/i)
  if (rgba) return Number(rgba[1])
  if (/^rgb\(/i.test(colorStr)) return 1
  return Number.NaN
}

const SAMPLE_STEPS: PublicProcessStep[] = [
  {
    id: 'p-1',
    title: 'Discovery and Strategy',
    phaseLabel: 'Kick-Off',
    weekStart: 1,
    weekEnd: 2,
    icon: 'compass',
  },
  {
    id: 'p-2',
    title: 'Design',
    phaseLabel: 'Design',
    weekStart: 2,
    weekEnd: 4,
    icon: 'palette',
  },
  {
    id: 'p-3',
    title: 'Development',
    phaseLabel: 'Build',
    weekStart: 4,
    weekEnd: 8,
    icon: 'code',
  },
]

describe('ScrollRevealText, ProcessTimeline & Zod schema validation', () => {
  it('parses words and inline icon tokens deterministically without layout shifts', () => {
    const parsed = parseScrollRevealText('HOW THE WORK {bolt} GETS DONE')
    expect(parsed.wordCount).toBe(5)
    expect(parsed.plainText).toBe('HOW THE WORK GETS DONE')
    expect(parsed.segments.map((s) => `${s.kind}:${s.value}`)).toEqual([
      'word:HOW',
      'word:THE',
      'word:WORK',
      'icon:bolt',
      'word:GETS',
      'word:DONE',
    ])

    const ranges = computeWordRanges(5, 0, 1, WORD_OVERLAP)
    expect(ranges).toHaveLength(5)
    expect(ranges[0]!.start).toBeCloseTo(0, 5)
    expect(ranges[0]!.end).toBeCloseTo(4 / 9, 5)
    expect(ranges[4]!.start).toBeCloseTo(4 / 9, 5)
    expect(ranges[4]!.end).toBeCloseTo(8 / 9, 5)
    // Overlapping windows allow ~4 words to fade smoothly together
    expect(ranges[3]!.start).toBeLessThan(ranges[0]!.end)

    const groups = computeGroupWindows(7, 0.92, 0.4)
    expect(groups).toHaveLength(7)
    expect(groups[1]!.start).toBeLessThan(groups[0]!.end)

    expect(formatProcessHeading('How the work gets done')).toBe('How the work gets done')
    expect(formatProcessHeading('How the work {zap} gets done')).toBe('How the work gets done')
    expect(formatStepTitleWithIcon('Design', 'palette')).toBe('Design {palette}')
  })

  it('brightens words progressively via color transform, reveals flat white icons smoothly, and reverses on scroll-up', async () => {
    const progress = motionValue(0)
    const { container } = render(
      <ScrollRevealText
        text="HOW THE WORK {zap} GETS DONE"
        progress={progress}
        start={0}
        end={1}
        icons={INLINE_REVEAL_ICONS}
      />
    )

    const outer = container.firstElementChild as HTMLElement
    // Real text is rendered once in the DOM without duplicate aria-label/sr-only copies
    expect(outer).not.toHaveAttribute('aria-label')
    expect(outer?.textContent?.replace(/\s+/g, ' ').trim()).toBe('HOW THE WORK GETS DONE')
    expect(container.querySelector('[data-icon-slot="true"]')).toHaveAttribute(
      'aria-hidden',
      'true'
    )

    const words = Array.from(container.querySelectorAll('.scroll-reveal-word')) as HTMLElement[]
    expect(words).toHaveLength(5)
    const iconWrapper = container.querySelector('.scroll-reveal-icon-slot > span') as HTMLElement
    const iconSvg = container.querySelector('.scroll-reveal-icon-slot svg')
    expect(iconWrapper).toBeTruthy()
    expect(iconSvg).toHaveAttribute('aria-hidden', 'true')
    expect(iconSvg).toHaveAttribute('stroke', 'currentColor')
    expect(iconSvg).toHaveAttribute('fill', 'none')
    expect(container.querySelectorAll('linearGradient, radialGradient, img')).toHaveLength(0)

    const flushFrame = () =>
      act(async () => {
        await new Promise((r) => setTimeout(r, 40))
      })

    // Initial unrevealed state (progress = 0): dim color and hidden blank icon slot
    expect(readCssColorAlpha(words[0]!.style.color)).toBeCloseTo(DIM_OPACITY, 2)
    expect(readCssColorAlpha(words[4]!.style.color)).toBeCloseTo(DIM_OPACITY, 2)
    expect(Number(iconWrapper.style.opacity)).toBeCloseTo(0, 2)

    // Mid-scroll (progress = 0.72): WORK done, zap revealed, DONE still transitioning
    progress.set(0.72)
    await flushFrame()
    expect(readCssColorAlpha(words[0]!.style.color)).toBeCloseTo(1, 2)
    expect(readCssColorAlpha(words[2]!.style.color)).toBeCloseTo(1, 2)
    expect(Number(iconWrapper.style.opacity)).toBeGreaterThan(0.95)
    expect(readCssColorAlpha(words[4]!.style.color)).toBeLessThan(1)

    // Full reveal (progress = 1): all words pure white and icon at full opacity
    progress.set(1)
    await flushFrame()
    expect(readCssColorAlpha(words[4]!.style.color)).toBeCloseTo(1, 2)
    expect(Number(iconWrapper.style.opacity)).toBeCloseTo(1, 2)

    // Scroll back up (progress = 0): reverses cleanly
    progress.set(0)
    await flushFrame()
    expect(readCssColorAlpha(words[0]!.style.color)).toBeCloseTo(DIM_OPACITY, 2)
    expect(Number(iconWrapper.style.opacity)).toBeCloseTo(0, 2)
  })

  it('renders immediately revealed without scroll animation under reduced motion', () => {
    const progress = motionValue(0)
    const { container } = render(
      <ScrollRevealText
        text="Discovery and Strategy {compass}"
        progress={progress}
        start={0}
        end={1}
        icons={INLINE_REVEAL_ICONS}
        reducedMotion
      />
    )
    const words = container.querySelectorAll('.scroll-reveal-word')
    expect(words).toHaveLength(3)
    expect(container.querySelector('[data-icon-slot="true"] svg')).toBeInTheDocument()
  })

  it('returns null without leaving any wrapper when there are no published steps', () => {
    const { container } = render(<ProcessTimeline steps={[]} />)
    expect(container.firstChild).toBeNull()
    expect(container.querySelector('#process')).toBeNull()
  })

  it('computes dynamic grid columns and week labels from step ranges', () => {
    const eightWeekMeta = computeProcessGridMeta(SAMPLE_STEPS)
    expect(eightWeekMeta.totalWeeks).toBe(8)
    expect(eightWeekMeta.columns[0]).toEqual({ week: 1, label: 'Week 1' })
    expect(eightWeekMeta.columns[7]).toEqual({ week: 8, label: 'Week 8' })

    const fwdConn = buildConnectorPath(
      { left: 0, top: 0, right: 200, bottom: 60, width: 200, height: 60 },
      { left: 260, top: 80, right: 500, bottom: 140, width: 240, height: 60 },
      1000
    )
    expect(fwdConn.path).toContain('M 200.0 30.0')
    expect(fwdConn.endX).toBe(260)

    const overlapConn = buildConnectorPath(
      { left: 0, top: 0, right: 250, bottom: 60, width: 250, height: 60 },
      { left: 125, top: 80, right: 500, bottom: 140, width: 375, height: 60 },
      1000
    )
    expect(overlapConn.path).toContain('M 250.0 30.0')
    expect(overlapConn.endX).toBe(125)

    const tenWeekMeta = computeProcessGridMeta([
      ...SAMPLE_STEPS,
      {
        id: 'p-4',
        title: 'Launch',
        phaseLabel: 'Launch',
        weekStart: 8,
        weekEnd: 10,
        icon: 'rocket',
      },
    ])
    expect(tenWeekMeta.totalWeeks).toBe(10)
    expect(tenWeekMeta.columns[9]).toEqual({ week: 10, label: 'Week 10' })
    expect(formatWeekRange(1, 2)).toBe('Week 1–2')
    expect(formatWeekRange(3, 3)).toBe('Week 3')
  })

  it('renders an ordered list with week-driven CSS grid coordinates and aria-hidden decor', () => {
    const { container } = render(
      <ProcessTimeline
        title="How the work gets done"
        subtitle="Structured weekly sprints from discovery to launch."
        steps={SAMPLE_STEPS}
      />
    )

    const section = container.querySelector('#process')
    expect(section).toBeInTheDocument()
    expect(section).toHaveAttribute('data-process-scroll', 'sticky')
    expect(section?.querySelector('.section-heading-eyebrow')).toHaveTextContent('Our Process')
    expect(section?.querySelector('.process-title .scroll-reveal-icon-slot')).toBeNull()
    expect(screen.getByRole('heading', { level: 2, name: 'How the work gets done' })).toBeVisible()

    // Ordered list semantics with screen-reader plain text via aria-label
    const list = container.querySelector('ol.process-steps-list')
    expect(list).toBeInTheDocument()
    const items = list?.querySelectorAll('li.process-step-item') ?? []
    expect(items).toHaveLength(3)

    // Verify dynamic CSS grid placement vars from weekStart/weekEnd and descending staircase rows
    expect(items[0]?.getAttribute('style')).toContain('--week-start: 1')
    expect(items[0]?.getAttribute('style')).toContain('--week-end: 3')
    expect(items[0]?.getAttribute('style')).toContain('--step-row: 1')

    expect(items[1]?.getAttribute('style')).toContain('--week-start: 2')
    expect(items[1]?.getAttribute('style')).toContain('--week-end: 5')
    expect(items[1]?.getAttribute('style')).toContain('--step-row: 2')

    expect(items[2]?.getAttribute('style')).toContain('--week-start: 4')
    expect(items[2]?.getAttribute('style')).toContain('--week-end: 9')
    expect(items[2]?.getAttribute('style')).toContain('--step-row: 3')

    // Grid lines, column header row, playhead, top track, connector dots, and left icon tiles are aria-hidden
    expect(container.querySelector('.process-grid-lines')).toHaveAttribute('aria-hidden', 'true')
    expect(container.querySelector('.process-week-headers')).toHaveAttribute('aria-hidden', 'true')
    expect(container.querySelector('.process-playhead-track')).toHaveAttribute(
      'aria-hidden',
      'true'
    )
    expect(container.querySelector('.process-top-track')).toHaveAttribute('aria-hidden', 'true')
    expect(container.querySelectorAll('.process-dot')[0]).toHaveAttribute('aria-hidden', 'true')
    expect(container.querySelectorAll('.process-icon-tile')[0]).toHaveAttribute(
      'aria-hidden',
      'true'
    )

    // Single icon only: left tile has SVG icon, title contains zero duplicate icon slots
    expect(items[0]?.querySelectorAll('.process-icon-tile svg')).toHaveLength(1)
    expect(items[0]?.querySelectorAll('.process-step-title svg')).toHaveLength(0)
    expect(items[0]).toHaveAccessibleName('Discovery and Strategy')
    expect(items[0]).toHaveAccessibleDescription('Week 1–2')

    // Accessible text stays directly in the DOM once without {token} markers
    const weekLabels = Array.from(container.querySelectorAll('.process-week-label')).map((el) =>
      el.textContent?.trim()
    )
    expect(weekLabels).toEqual(['Week 1–2', 'Week 2–4', 'Week 4–8'])
    expect(container.querySelectorAll('.process-step-title')[0]?.textContent?.trim()).toBe(
      'Discovery and Strategy'
    )
  })

  it('validates title, phaseLabel, week bounds, and icon allow-list in Zod', () => {
    expect(
      processStepInputSchema.safeParse({
        title: 'Discovery and Strategy',
        phaseLabel: 'Kick-Off',
        weekStart: 1,
        weekEnd: 2,
        icon: 'compass',
        status: 'draft',
      }).success
    ).toBe(true)

    expect(
      processStepInputSchema.safeParse({
        title: '',
        phaseLabel: 'Kick-Off',
        weekStart: 1,
        weekEnd: 2,
        icon: 'compass',
        status: 'draft',
      }).success
    ).toBe(false)

    expect(
      processStepInputSchema.safeParse({
        title: 'Design',
        phaseLabel: 'Phase label that exceeds twenty four chars',
        weekStart: 1,
        weekEnd: 2,
        icon: 'palette',
        status: 'draft',
      }).success
    ).toBe(false)

    expect(
      processStepInputSchema.safeParse({
        title: 'Invalid range',
        phaseLabel: 'Build',
        weekStart: 5,
        weekEnd: 3,
        icon: 'code',
        status: 'draft',
      }).success
    ).toBe(false)

    expect(
      processStepInputSchema.safeParse({
        title: 'Out of bounds',
        phaseLabel: 'Launch',
        weekStart: 1,
        weekEnd: 13,
        icon: 'rocket',
        status: 'draft',
      }).success
    ).toBe(false)

    expect(
      processStepInputSchema.safeParse({
        title: 'Invalid icon',
        phaseLabel: 'QA',
        weekStart: 2,
        weekEnd: 4,
        icon: 'unknown-icon',
        status: 'draft',
      }).success
    ).toBe(false)
  })
})
