import type {
  CSSProperties,
  FocusEventHandler,
  MouseEventHandler,
  PointerEventHandler,
} from 'react'

export interface PricingButtonProps {
  href?: string
  label: string
  featured?: boolean
  as?: 'a' | 'button'
  type?: 'button' | 'submit' | 'reset'
  disabled?: boolean
  variant?: 'pricing' | 'dark-outline'
  arrowDirection?: 'right' | 'diagonal'
  className?: string
  style?: CSSProperties
  ariaLabel?: string
  testId?: string
  onClick?: MouseEventHandler<HTMLAnchorElement | HTMLButtonElement>
  onPointerEnter?: PointerEventHandler<HTMLAnchorElement | HTMLButtonElement>
  onFocus?: FocusEventHandler<HTMLAnchorElement | HTMLButtonElement>
}

function ArrowRightIcon() {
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

function ArrowDiagonalIcon() {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M7 17 17 7" />
      <path d="M7 7h10v10" />
    </svg>
  )
}

export default function PricingButton({
  href = '#contact',
  label,
  featured = false,
  as = 'a',
  type = 'button',
  disabled = false,
  variant = 'pricing',
  arrowDirection = 'right',
  className,
  style: customStyle,
  ariaLabel,
  testId,
  onClick,
  onPointerEnter,
  onFocus,
}: PricingButtonProps) {
  const variantClass =
    variant === 'dark-outline'
      ? 'pricing-cta-btn pricing-cta-btn--dark-outline'
      : featured
        ? 'btn-primary pricing-cta-btn pricing-cta-btn--featured'
        : 'btn-ghost-light pricing-cta-btn pricing-cta-btn--light'

  const baseClass = [variantClass, className].filter(Boolean).join(' ')

  const style: CSSProperties | undefined =
    variant === 'pricing'
      ? {
          display: 'flex',
          justifyContent: 'center',
          alignItems: 'center',
          width: '100%',
          padding: 13,
          textAlign: 'center',
          ...customStyle,
        }
      : customStyle

  const Icon = arrowDirection === 'diagonal' ? ArrowDiagonalIcon : ArrowRightIcon

  const content =
    arrowDirection === 'diagonal' ? (
      <span className="pricing-cta-inner pricing-cta-inner--diagonal">
        <span className="pricing-cta-label">{label}</span>
        <span className="pricing-cta-arrow-slot" aria-hidden="true">
          <span className="pricing-cta-arrow pricing-cta-arrow--out">
            <Icon />
          </span>
          <span className="pricing-cta-arrow pricing-cta-arrow--in">
            <Icon />
          </span>
        </span>
      </span>
    ) : (
      <span className="pricing-cta-inner">
        <span className="pricing-cta-arrow pricing-cta-arrow--in" aria-hidden="true">
          <Icon />
        </span>
        <span className="pricing-cta-label">{label}</span>
        <span className="pricing-cta-arrow pricing-cta-arrow--out" aria-hidden="true">
          <Icon />
        </span>
      </span>
    )

  if (as === 'button') {
    return (
      <button
        type={type}
        disabled={disabled}
        className={baseClass}
        style={style}
        aria-label={ariaLabel}
        data-testid={testId}
        onClick={onClick}
        onPointerEnter={onPointerEnter}
        onFocus={onFocus}
      >
        {content}
      </button>
    )
  }

  return (
    <a
      href={href}
      className={baseClass}
      style={style}
      aria-label={ariaLabel}
      data-testid={testId}
      onClick={onClick}
      onPointerEnter={onPointerEnter}
      onFocus={onFocus}
    >
      {content}
    </a>
  )
}
