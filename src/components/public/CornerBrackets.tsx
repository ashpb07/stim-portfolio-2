import type { ReactNode } from 'react'

interface CornerBracketsProps {
  children: ReactNode
  className?: string
}

const CORNERS = ['tl', 'tr', 'bl', 'br'] as const

/**
 * Reusable viewfinder corner-bracket frame wrapping an interactive control.
 * Renders four non-interactive `aria-hidden` L-shaped corner marks parameterized
 * via CSS variables (`--cb-ox`, `--cb-oy-top`, `--cb-oy-bottom`, `--cb-arm`).
 */
export default function CornerBrackets({ children, className }: CornerBracketsProps) {
  return (
    <span className={className ? `nav-bracket-wrap ${className}` : 'nav-bracket-wrap'}>
      {children}
      <span className="nav-brackets" aria-hidden="true">
        {CORNERS.map((corner) => (
          <span key={corner} className={`nav-bracket-corner nav-bracket-corner--${corner}`} />
        ))}
      </span>
    </span>
  )
}
