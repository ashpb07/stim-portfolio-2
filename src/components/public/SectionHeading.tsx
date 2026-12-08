import type { CSSProperties, ReactNode } from 'react'

export const SECTION_HEADING_TOKENS = {
  eyebrowFontFamily: "var(--font-dm-sans), 'DM Sans', sans-serif",
  eyebrowFontWeight: 500,
  eyebrowFontSize: '11px',
  eyebrowLetterSpacing: '0.12em',
  eyebrowTextTransform: 'uppercase',
  eyebrowMarginBottom: '16px',
  titleFontFamily: "var(--font-kanit), 'Kanit', sans-serif",
  titleFontWeight: 800,
  titleFontSize: 'clamp(3.5rem, 10vw, 120px)',
  titleLineHeight: 0.92,
  titleLetterSpacing: '-0.04em',
  titleTextTransform: 'uppercase',
} as const

export interface SectionHeadingProps {
  eyebrow?: string | null
  title: ReactNode
  as?: 'h1' | 'h2' | 'h3'
  id?: string
  tone: 'light' | 'dark'
  align?: 'left' | 'center'
  subtitle?: ReactNode
  gradientTitle?: boolean
  className?: string
  eyebrowClassName?: string
  titleClassName?: string
  subtitleClassName?: string
  style?: CSSProperties
  titleStyle?: CSSProperties
}

export default function SectionHeading({
  eyebrow,
  title,
  as = 'h2',
  id,
  tone,
  align = 'left',
  subtitle,
  gradientTitle = false,
  className,
  eyebrowClassName,
  titleClassName,
  subtitleClassName,
  style,
  titleStyle,
}: SectionHeadingProps) {
  const HeadingTag = as
  const trimmedEyebrow = typeof eyebrow === 'string' ? eyebrow.trim() : ''

  const rootClasses = [
    'section-heading',
    `section-heading--${tone}`,
    align === 'center' ? 'section-heading--center' : 'section-heading--left',
    className,
  ]
    .filter(Boolean)
    .join(' ')

  const eyebrowClasses = ['section-heading-eyebrow', eyebrowClassName].filter(Boolean).join(' ')
  const headingClasses = [
    'display',
    'section-heading-title',
    gradientTitle ? 'hero-gradient' : null,
    titleClassName,
  ]
    .filter(Boolean)
    .join(' ')
  const subClasses = ['section-heading-subtitle', subtitleClassName].filter(Boolean).join(' ')

  return (
    <div className={rootClasses} style={style}>
      {trimmedEyebrow.length > 0 && <span className={eyebrowClasses}>{trimmedEyebrow}</span>}
      <HeadingTag id={id} className={headingClasses} style={titleStyle}>
        {title}
      </HeadingTag>
      {subtitle ? <p className={subClasses}>{subtitle}</p> : null}
    </div>
  )
}
