import type { CSSProperties } from 'react'

export interface PricingButtonProps {
  href: string
  label: string
  featured: boolean
}

function ArrowIcon() {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M5 12h14" />
      <path d="m13 6 6 6-6 6" />
    </svg>
  )
}

export default function PricingButton({ href, label, featured }: PricingButtonProps) {
  const baseClass = featured
    ? 'btn-primary pricing-cta-btn pricing-cta-btn--featured'
    : 'btn-ghost-light pricing-cta-btn pricing-cta-btn--light'
  const style: CSSProperties = {
    display: 'flex',
    justifyContent: 'center',
    alignItems: 'center',
    width: '100%',
    padding: 13,
    textAlign: 'center',
  }

  return (
    <a href={href} className={baseClass} style={style}>
      <span className="pricing-cta-inner">
        <span className="pricing-cta-arrow pricing-cta-arrow--in" aria-hidden="true">
          <ArrowIcon />
        </span>
        <span className="pricing-cta-label">{label}</span>
        <span className="pricing-cta-arrow pricing-cta-arrow--out" aria-hidden="true">
          <ArrowIcon />
        </span>
      </span>
    </a>
  )
}
