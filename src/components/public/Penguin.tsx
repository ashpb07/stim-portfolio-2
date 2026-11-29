import { useId } from 'react'
import type { CSSProperties } from 'react'

interface PenguinProps {
  size?: number | string
  className?: string
  style?: CSSProperties
}

export default function Penguin({ size = 300, className, style }: PenguinProps) {
  const uid = useId().replace(/:/g, '')
  const bodyId = `${uid}-pg-body`
  const bellyId = `${uid}-pg-belly`
  const screenId = `${uid}-pg-screen`
  const glowId = `${uid}-pg-glow`
  const shadowId = `${uid}-pg-shadow`
  const screenGlowId = `${uid}-pg-screenglow`

  const isNumeric = typeof size === 'number'

  return (
    <svg
      width={isNumeric ? size : undefined}
      height={isNumeric ? size * 1.12 : undefined}
      viewBox="0 0 360 400"
      xmlns="http://www.w3.org/2000/svg"
      aria-label="Stim Solutions penguin mascot"
      className={className}
      style={{
        display: 'block',
        height: isNumeric ? undefined : 'auto',
        ...style,
      }}
    >
      <defs>
        <radialGradient id={bodyId} cx="42%" cy="38%" r="58%">
          <stop offset="0%" stopColor="#1e293b" />
          <stop offset="100%" stopColor="#0a1120" />
        </radialGradient>
        <radialGradient id={bellyId} cx="50%" cy="42%" r="54%">
          <stop offset="0%" stopColor="#f8fafc" />
          <stop offset="100%" stopColor="#e2eaf4" />
        </radialGradient>
        <radialGradient id={screenId} cx="28%" cy="28%" r="78%">
          <stop offset="0%" stopColor="#1d4ed8" />
          <stop offset="50%" stopColor="#1e3a8a" />
          <stop offset="100%" stopColor="#0f172a" />
        </radialGradient>
        <filter id={glowId} x="-40%" y="-40%" width="180%" height="180%">
          <feGaussianBlur in="SourceGraphic" stdDeviation="5" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
        <filter id={shadowId}>
          <feDropShadow dx="0" dy="12" stdDeviation="18" floodColor="#000" floodOpacity="0.35" />
        </filter>
        <filter id={screenGlowId} x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur in="SourceGraphic" stdDeviation="2.5" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>

      <g filter={`url(#${shadowId})`}>
        <ellipse cx="180" cy="272" rx="95" ry="108" fill={`url(#${bodyId})`} />
        <ellipse cx="180" cy="284" rx="56" ry="82" fill={`url(#${bellyId})`} />
        <ellipse cx="81" cy="268" rx="24" ry="62" fill="#0a1120" transform="rotate(-10 81 268)" />
        <ellipse cx="279" cy="268" rx="24" ry="62" fill="#0a1120" transform="rotate(10 279 268)" />
        <ellipse cx="152" cy="374" rx="30" ry="11" fill="#f59e0b" transform="rotate(-10 152 374)" />
        <ellipse cx="208" cy="374" rx="30" ry="11" fill="#f59e0b" transform="rotate(10 208 374)" />
        <circle cx="180" cy="144" r="76" fill={`url(#${bodyId})`} />
        <ellipse cx="180" cy="161" rx="40" ry="50" fill={`url(#${bellyId})`} />
      </g>

      <circle cx="155" cy="130" r="15" fill="white" />
      <circle cx="205" cy="130" r="15" fill="white" />
      <circle cx="158" cy="131" r="8" fill="#0a1120" />
      <circle cx="208" cy="131" r="8" fill="#0a1120" />
      <circle cx="160" cy="128" r="3" fill="white" />
      <circle cx="210" cy="128" r="3" fill="white" />

      <polygon points="180,153 164,166 196,166" fill="#f59e0b" />
      <line x1="164" y1="160" x2="196" y2="160" stroke="#d97706" strokeWidth="1.5" />

      <rect x="105" y="56" width="150" height="64" rx="16" fill="#111827" />
      <rect x="100" y="100" width="160" height="22" rx="11" fill="#1f2937" />
      <rect x="107" y="62" width="146" height="8" rx="4" fill="#374151" opacity="0.7" />
      <rect x="107" y="74" width="146" height="6" rx="3" fill="#6b7280" opacity="0.35" />
      <rect x="107" y="84" width="146" height="6" rx="3" fill="#374151" opacity="0.5" />
      <rect x="107" y="94" width="146" height="6" rx="3" fill="#6b7280" opacity="0.25" />
      <rect x="107" y="68" width="146" height="3" rx="1.5" fill="#3b82f6" opacity="0.5" />
      <circle cx="180" cy="46" r="18" fill="#1f2937" />
      <circle cx="180" cy="46" r="11" fill="#3b82f6" filter={`url(#${glowId})`} />
      <circle cx="174" cy="40" r="4.5" fill="#93c5fd" opacity="0.9" />

      <rect x="148" y="304" width="64" height="6" rx="3" fill="#1e293b" />
      <rect x="88" y="308" width="184" height="58" rx="10" fill="#1e293b" />
      <rect x="96" y="316" width="168" height="42" rx="7" fill="#0f172a" />
      <rect x="98" y="318" width="164" height="38" rx="6" fill={`url(#${screenId})`} />
      <rect x="100" y="320" width="80" height="3" rx="1.5" fill="rgba(255,255,255,0.07)" />
      <rect
        x="108"
        y="327"
        width="52"
        height="2.5"
        rx="1.25"
        fill="#60a5fa"
        opacity="0.95"
        filter={`url(#${screenGlowId})`}
      />
      <rect x="114" y="333" width="76" height="2.5" rx="1.25" fill="#93c5fd" opacity="0.55" />
      <rect x="114" y="339" width="40" height="2.5" rx="1.25" fill="#60a5fa" opacity="0.8" />
      <rect x="114" y="345" width="64" height="2.5" rx="1.25" fill="#93c5fd" opacity="0.45" />
      <rect x="114" y="351" width="32" height="2.5" rx="1.25" fill="#60a5fa" opacity="0.7" />
      <rect
        x="150"
        y="351"
        width="7"
        height="2.5"
        rx="1.25"
        fill="#bfdbfe"
        opacity="0.95"
        filter={`url(#${screenGlowId})`}
      />
      <rect x="88" y="364" width="184" height="5" rx="2.5" fill="#0f172a" />
      <rect x="155" y="338" width="50" height="30" rx="6" fill="#0f172a" opacity="0.6" />
    </svg>
  )
}
