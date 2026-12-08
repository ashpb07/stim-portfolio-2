import { afterEach, describe, expect, it, vi } from 'vitest'
import { render } from '@testing-library/react'

const reducedState = vi.hoisted(() => ({ value: false }))

vi.mock('framer-motion', async (importOriginal) => {
  const actual = await importOriginal<typeof import('framer-motion')>()
  return {
    ...actual,
    useReducedMotion: () => reducedState.value,
  }
})

import RevealText, { tokenizeRevealWords } from '@/components/public/RevealText'

describe('RevealText word-level reveal and typography safety', () => {
  afterEach(() => {
    reducedState.value = false
  })

  it('tokenizes words without splitting characters and preserves phrase emphasis boundaries', () => {
    const sample =
      'We focus on web design, development, branding, and AI — working toward every project.'
    const tokens = tokenizeRevealWords(sample, ['web design', 'development', 'branding', 'AI'])

    expect(tokens.map((t) => t.word)).toEqual([
      'We',
      'focus',
      'on',
      'web',
      'design,',
      'development,',
      'branding,',
      'and',
      'AI',
      '—',
      'working',
      'toward',
      'every',
      'project.',
    ])

    const designToken = tokens.find((t) => t.word === 'design,')
    expect(designToken?.parts).toEqual([
      { text: 'design', emphasize: true },
      { text: ',', emphasize: false },
    ])

    const aiToken = tokens.find((t) => t.word === 'AI')
    expect(aiToken?.parts).toEqual([{ text: 'AI', emphasize: true }])
  })

  it('wraps every word in a nowrap span and reads once via sr-only without duplicating visible copy', () => {
    const sample = 'Crafting exceptional digital experiences and scaling every project cleanly.'
    const { container } = render(
      <RevealText text={sample} className="about-body-text" highlightPhrases={['scaling']} />
    )

    const p = container.querySelector('p.about-body-text')
    expect(p).not.toBeNull()

    const srOnly = p?.querySelector('.sr-only')
    expect(srOnly?.textContent).toBe(sample)

    const hiddenVisual = p?.querySelector('[aria-hidden="true"]')
    expect(hiddenVisual).not.toBeNull()

    const wordSpans = hiddenVisual?.querySelectorAll('.reveal-word')
    expect(wordSpans).toHaveLength(9)
    expect(Array.from(wordSpans ?? []).map((w) => w.textContent)).toEqual([
      'Crafting',
      'exceptional',
      'digital',
      'experiences',
      'and',
      'scaling',
      'every',
      'project',
      'cleanly.',
    ])
    expect(wordSpans?.[1]?.textContent).toBe('exceptional')
    expect(wordSpans?.[5]?.querySelector('.reveal-word-emphasis')?.textContent).toBe('scaling')
  })

  it('renders plain full-opacity word spans under prefers-reduced-motion', () => {
    reducedState.value = true

    const sample = 'Web design, development, branding, and AI showcase.'
    const { container } = render(
      <RevealText
        text={sample}
        className="about-body-text"
        highlightPhrases={['web design', 'development', 'branding', 'AI']}
      />
    )

    const p = container.querySelector('p.about-body-text') as HTMLParagraphElement | null
    expect(p).not.toBeNull()
    expect(p?.style.opacity).toBe('1')
    expect(p?.querySelector('.sr-only')).toBeNull()
    expect(p?.querySelectorAll('.reveal-word')).toHaveLength(7)
    expect(p?.querySelectorAll('.reveal-word-emphasis').length).toBeGreaterThanOrEqual(4)
  })
})
