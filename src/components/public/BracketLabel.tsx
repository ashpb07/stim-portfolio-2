import { Fragment, type CSSProperties } from 'react'

export interface BracketLabelProps {
  text: string
  as?: 'p' | 'span'
  className?: string
  ariaHidden?: boolean
  style?: CSSProperties
}

export function splitBracketLabelSegments(raw: string): string[] {
  return raw
    .split(/\s*[·•]\s*/)
    .map((part) => part.trim())
    .filter(Boolean)
}

/**
 * Shared bracketed uppercase label (`[ TECH · CREATIVE · AGENCY ]`, `[ BUILD. SCALE. GROW. ]`).
 * Keeps typography locked across Navbar and Hero while hiding decorative brackets and middle-dot
 * separators from screen readers so the words read as one clean phrase.
 */
export default function BracketLabel({
  text,
  as = 'p',
  className,
  ariaHidden = false,
  style,
}: BracketLabelProps) {
  const segments = splitBracketLabelSegments(text)
  if (segments.length === 0) return null

  const Tag = as
  const rootClassName = ['bracket-label', className ?? ''].filter(Boolean).join(' ')

  return (
    <Tag className={rootClassName} aria-hidden={ariaHidden ? 'true' : undefined} style={style}>
      <span className="bracket-label-bracket" aria-hidden="true">
        {'[ '}
      </span>
      {segments.map((segment, idx) => (
        <Fragment key={`${segment}-${idx}`}>
          {idx > 0 ? (
            <>
              {' '}
              <span className="bracket-label-sep" aria-hidden="true">
                ·
              </span>{' '}
            </>
          ) : null}
          <span className="bracket-label-word">{segment}</span>
        </Fragment>
      ))}
      <span className="bracket-label-bracket" aria-hidden="true">
        {' ]'}
      </span>
    </Tag>
  )
}
