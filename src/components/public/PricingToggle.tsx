'use client'

import { useCallback, useRef, type KeyboardEvent } from 'react'

export type BillingOption = 'primary' | 'alt'

export interface PricingToggleProps {
  primaryLabel: string
  altLabel: string
  selected: BillingOption
  discountPct: number | null
  onChange: (next: BillingOption) => void
}

export default function PricingToggle({
  primaryLabel,
  altLabel,
  selected,
  discountPct,
  onChange,
}: PricingToggleProps) {
  const primaryRef = useRef<HTMLButtonElement | null>(null)
  const altRef = useRef<HTMLButtonElement | null>(null)

  const selectAndFocus = useCallback(
    (next: BillingOption) => {
      onChange(next)
      if (next === 'primary') {
        primaryRef.current?.focus()
      } else {
        altRef.current?.focus()
      }
    },
    [onChange]
  )

  const handleKeyDown = (option: BillingOption, event: KeyboardEvent<HTMLButtonElement>) => {
    if (
      event.key === 'ArrowRight' ||
      event.key === 'ArrowDown' ||
      event.key === 'ArrowLeft' ||
      event.key === 'ArrowUp'
    ) {
      event.preventDefault()
      selectAndFocus(option === 'primary' ? 'alt' : 'primary')
      return
    }
    if (event.key === ' ' || event.key === 'Enter') {
      event.preventDefault()
      onChange(option)
    }
  }

  return (
    <div className="pricing-toggle-wrap">
      <div
        role="radiogroup"
        aria-label="Billing options"
        className="pricing-toggle-pill"
        data-selected={selected}
      >
        <span aria-hidden="true" className="pricing-toggle-thumb" />

        <button
          ref={primaryRef}
          type="button"
          role="radio"
          aria-checked={selected === 'primary'}
          tabIndex={selected === 'primary' ? 0 : -1}
          className="pricing-toggle-option"
          data-active={selected === 'primary' ? 'true' : 'false'}
          onClick={() => onChange('primary')}
          onKeyDown={(e) => handleKeyDown('primary', e)}
        >
          <span>{primaryLabel}</span>
        </button>

        <button
          ref={altRef}
          type="button"
          role="radio"
          aria-checked={selected === 'alt'}
          tabIndex={selected === 'alt' ? 0 : -1}
          className="pricing-toggle-option"
          data-active={selected === 'alt' ? 'true' : 'false'}
          onClick={() => onChange('alt')}
          onKeyDown={(e) => handleKeyDown('alt', e)}
        >
          <span>{altLabel}</span>
          {discountPct !== null && (
            <span
              className="pricing-toggle-badge"
              data-active={selected === 'alt' ? 'true' : 'false'}
            >
              -{discountPct}%
            </span>
          )}
        </button>
      </div>
    </div>
  )
}
