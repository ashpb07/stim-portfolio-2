import { afterEach, describe, expect, it, vi } from 'vitest'
import { act, render, screen } from '@testing-library/react'
import ProcessTimeline, {
  computeProcessGridMeta,
  formatWeekRange,
} from '@/sections/ProcessTimeline'
import { processStepInputSchema } from '@/lib/validation/cms'
import type { PublicProcessStep } from '@/lib/services/public-content'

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

describe('ProcessTimeline section & Zod schema validation', () => {
  const originalIntersectionObserver = globalThis.IntersectionObserver

  afterEach(() => {
    globalThis.IntersectionObserver = originalIntersectionObserver
    vi.restoreAllMocks()
  })

  it('returns null without leaving any wrapper when there are no published steps', () => {
    const { container } = render(<ProcessTimeline steps={[]} />)
    expect(container.firstChild).toBeNull()
    expect(container.querySelector('#process')).toBeNull()
  })

  it('computes dynamic grid columns and week labels from step ranges', () => {
    const eightWeekMeta = computeProcessGridMeta(SAMPLE_STEPS)
    expect(eightWeekMeta.totalWeeks).toBe(8)
    expect(eightWeekMeta.columns[0]).toEqual({ week: 1, label: 'Start' })
    expect(eightWeekMeta.columns[7]).toEqual({ week: 8, label: 'Week 8' })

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
    let observerCallback: IntersectionObserverCallback | null = null
    class MockIO implements IntersectionObserver {
      readonly root = null
      readonly rootMargin = ''
      readonly scrollMargin = ''
      readonly thresholds = []
      constructor(cb: IntersectionObserverCallback) {
        observerCallback = cb
      }
      observe() {}
      unobserve() {}
      disconnect() {}
      takeRecords(): IntersectionObserverEntry[] {
        return []
      }
    }
    globalThis.IntersectionObserver = MockIO

    const { container } = render(
      <ProcessTimeline
        title="How the work gets done"
        subtitle="Structured weekly sprints from discovery to launch."
        steps={SAMPLE_STEPS}
      />
    )

    const section = container.querySelector('#process')
    expect(section).toBeInTheDocument()
    expect(section).toHaveAttribute('data-process-revealed', 'false')
    expect(screen.getByRole('heading', { level: 2, name: 'How the work gets done' })).toBeVisible()
    expect(screen.getByText('Structured weekly sprints from discovery to launch.')).toBeVisible()

    // Ordered list semantics with each step and its weeks included in screen-reader text once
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

    // Grid lines, skeletons, and connector dots must be aria-hidden
    expect(container.querySelector('.process-grid-lines')).toHaveAttribute('aria-hidden', 'true')
    expect(container.querySelector('.process-week-headers')).toHaveAttribute('aria-hidden', 'true')
    expect(container.querySelectorAll('.process-card-skeleton')[0]).toHaveAttribute(
      'aria-hidden',
      'true'
    )
    expect(container.querySelectorAll('.process-dot')[0]).toHaveAttribute('aria-hidden', 'true')

    // Week label text appears cleanly inside each list item
    expect(screen.getByText('Week 1–2')).toBeInTheDocument()
    expect(screen.getByText('Week 2–4')).toBeInTheDocument()
    expect(screen.getByText('Week 4–8')).toBeInTheDocument()

    // Simulate scrolling into view
    act(() => {
      observerCallback?.(
        [{ isIntersecting: true } as IntersectionObserverEntry],
        {} as IntersectionObserver
      )
    })
    expect(section).toHaveAttribute('data-process-revealed', 'true')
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
