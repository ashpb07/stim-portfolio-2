'use client'

import {
  Fragment,
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  type CSSProperties,
  type RefObject,
} from 'react'

type WaterTextTag = 'h1' | 'h2' | 'h3' | 'p' | 'span' | 'div'

type WaterCssStyle = CSSProperties & {
  '--water-filter'?: string
}

export interface WaterLetterTextProps {
  lines: string[]
  as?: WaterTextTag
  className?: string
  style?: CSSProperties
  'data-testid'?: string
}

interface LineToken {
  type: 'word' | 'space'
  chars: Array<{ ch: string; index: number }>
  raw: string
}

function tokenizeLines(lines: string[]): {
  tokenizedLines: LineToken[][]
  accessibleText: string
} {
  let cursor = 0
  const tokenizedLines: LineToken[][] = lines.map((line) =>
    line
      .split(/(\s+)/)
      .filter((part) => part.length > 0)
      .map((part) => {
        if (/^\s+$/.test(part)) {
          return { type: 'space' as const, chars: [], raw: part }
        }
        const chars = Array.from(part).map((ch) => ({ ch, index: cursor++ }))
        return { type: 'word' as const, chars, raw: part }
      })
  )

  return {
    tokenizedLines,
    accessibleText: lines.join(' '),
  }
}

/**
 * Manages per-letter hover water caustics and cursor specular offset via DOM
 * attributes/CSS variables and a single `requestAnimationFrame` turbulence loop
 * that runs strictly while a letter is lit. Zero React re-renders on pointer move.
 */
export function useWaterLetterHover<T extends HTMLElement>(
  rootRef: RefObject<T | null>,
  turbulenceRef: RefObject<SVGFETurbulenceElement | null>,
  layoutKey: string
): void {
  useEffect(() => {
    const root = rootRef.current
    if (!root || typeof window === 'undefined') return

    const hoverNoneQuery = window.matchMedia('(hover: none)')
    const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)')

    // Safari / non-Chromium WebKit has known bugs clipping SVG filters over
    // background-clip: text; fall back cleanly to the animated CSS gradient layer.
    const ua = window.navigator?.userAgent ?? ''
    const isSafariWebKit =
      /Safari/i.test(ua) && !/Chrome|Chromium|Edg|CriOS|FxiOS|OPR|Android/i.test(ua)
    if (isSafariWebKit) {
      root.dataset.waterFallback = 'true'
    }

    const baseChars = Array.from(root.querySelectorAll<HTMLElement>('[data-char-index]'))
    const overlayMap = new Map<string, HTMLElement>()
    for (const overlayEl of root.querySelectorAll<HTMLElement>('[data-water-index]')) {
      const idx = overlayEl.dataset.waterIndex
      if (idx !== undefined) overlayMap.set(idx, overlayEl)
    }

    let activeIndex: string | null = null
    let activeOverlay: HTMLElement | null = null
    let activeBase: HTMLElement | null = null

    let animRafId: number | null = null
    let staticHoverRafId: number | null = null
    let startTime = 0
    let lastFrameTime = 0
    let slowFrameStreak = 0
    let listenersAttached = false

    let pointerClientX = 0
    let pointerClientY = 0
    let pointerDirty = false

    const stopTurbulenceLoop = () => {
      if (animRafId !== null) {
        window.cancelAnimationFrame(animRafId)
        animRafId = null
      }
      if (staticHoverRafId !== null) {
        window.cancelAnimationFrame(staticHoverRafId)
        staticHoverRafId = null
      }
      slowFrameStreak = 0
      lastFrameTime = 0
    }

    const updateCursorGlow = (
      overlayEl: HTMLElement,
      baseEl: HTMLElement,
      cx: number,
      cy: number
    ) => {
      const rect = baseEl.getBoundingClientRect()
      if (rect.width > 0 && rect.height > 0) {
        const lx = Math.max(0, Math.min(rect.width, cx - rect.left))
        const ly = Math.max(0, Math.min(rect.height, cy - rect.top))
        overlayEl.style.setProperty('--lx', `${lx.toFixed(1)}px`)
        overlayEl.style.setProperty('--ly', `${ly.toFixed(1)}px`)
      }
    }

    const stepTurbulence = (now: number) => {
      animRafId = null
      if (!activeOverlay || !activeBase || reducedMotionQuery.matches) return

      if (pointerDirty) {
        updateCursorGlow(activeOverlay, activeBase, pointerClientX, pointerClientY)
        pointerDirty = false
      }

      if (lastFrameTime > 0) {
        const delta = now - lastFrameTime
        if (delta > 65 && delta < 250) {
          slowFrameStreak += 1
          if (slowFrameStreak >= 6) {
            root.dataset.waterFallback = 'true'
            return
          }
        } else {
          slowFrameStreak = 0
        }
      }
      lastFrameTime = now

      const turb = turbulenceRef.current
      if (turb && root.dataset.waterFallback !== 'true') {
        if (startTime === 0) startTime = now
        const elapsed = now - startTime
        const bfX = 0.024 + Math.sin(elapsed * 0.0014) * 0.006
        const bfY = 0.054 + Math.cos(elapsed * 0.0011) * 0.008
        turb.setAttribute('baseFrequency', `${bfX.toFixed(4)} ${bfY.toFixed(4)}`)
      }

      animRafId = window.requestAnimationFrame(stepTurbulence)
    }

    const clearActiveLetter = () => {
      if (activeOverlay) {
        delete activeOverlay.dataset.lit
      }
      activeIndex = null
      activeOverlay = null
      activeBase = null
      pointerDirty = false
      stopTurbulenceLoop()
    }

    const findLetterAtEvent = (e: PointerEvent): HTMLElement | null => {
      if (e.target instanceof Element) {
        const direct = e.target.closest<HTMLElement>('[data-char-index]')
        if (direct && root.contains(direct)) {
          return direct
        }
      }
      if (e.clientX !== 0 || e.clientY !== 0) {
        for (const candidate of baseChars) {
          const rect = candidate.getBoundingClientRect()
          if (
            rect.width > 0 &&
            rect.height > 0 &&
            e.clientX >= rect.left &&
            e.clientX <= rect.right &&
            e.clientY >= rect.top &&
            e.clientY <= rect.bottom
          ) {
            return candidate
          }
        }
      }
      return null
    }

    const setActiveLetter = (baseEl: HTMLElement | null) => {
      const nextIndex = baseEl?.dataset.charIndex ?? null
      if (nextIndex === activeIndex) return

      if (activeOverlay) {
        delete activeOverlay.dataset.lit
      }

      activeIndex = nextIndex
      if (nextIndex === null || !baseEl) {
        activeOverlay = null
        activeBase = null
        stopTurbulenceLoop()
        return
      }

      const nextOverlay = overlayMap.get(nextIndex) ?? null
      activeBase = baseEl
      activeOverlay = nextOverlay
      if (!nextOverlay) {
        stopTurbulenceLoop()
        return
      }

      if (!reducedMotionQuery.matches) {
        updateCursorGlow(nextOverlay, baseEl, pointerClientX, pointerClientY)
        pointerDirty = false
      }
      nextOverlay.dataset.lit = 'true'

      if (!reducedMotionQuery.matches && root.dataset.waterFallback !== 'true') {
        if (animRafId === null) {
          startTime = 0
          lastFrameTime = 0
          animRafId = window.requestAnimationFrame(stepTurbulence)
        }
      }
    }

    const handlePointerMove = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return
      pointerClientX = e.clientX
      pointerClientY = e.clientY

      const hitBase = findLetterAtEvent(e)
      const nextIndex = hitBase?.dataset.charIndex ?? null

      if (nextIndex !== activeIndex) {
        setActiveLetter(hitBase)
        return
      }

      if (activeOverlay && activeBase && !reducedMotionQuery.matches) {
        pointerDirty = true
        if (root.dataset.waterFallback === 'true' && staticHoverRafId === null) {
          staticHoverRafId = window.requestAnimationFrame(() => {
            staticHoverRafId = null
            if (activeOverlay && activeBase && pointerDirty) {
              updateCursorGlow(activeOverlay, activeBase, pointerClientX, pointerClientY)
              pointerDirty = false
            }
          })
        }
      }
    }

    const handlePointerLeave = () => {
      clearActiveLetter()
    }

    const attach = () => {
      if (listenersAttached) return
      root.addEventListener('pointermove', handlePointerMove, { passive: true })
      root.addEventListener('pointerleave', handlePointerLeave)
      root.addEventListener('pointercancel', handlePointerLeave)
      listenersAttached = true
    }

    const detach = () => {
      if (!listenersAttached) return
      root.removeEventListener('pointermove', handlePointerMove)
      root.removeEventListener('pointerleave', handlePointerLeave)
      root.removeEventListener('pointercancel', handlePointerLeave)
      listenersAttached = false
      clearActiveLetter()
    }

    const syncEnvironment = () => {
      if (hoverNoneQuery.matches) {
        detach()
        return
      }
      attach()
      if (reducedMotionQuery.matches) {
        stopTurbulenceLoop()
      }
    }

    syncEnvironment()
    hoverNoneQuery.addEventListener('change', syncEnvironment)
    reducedMotionQuery.addEventListener('change', syncEnvironment)

    return () => {
      hoverNoneQuery.removeEventListener('change', syncEnvironment)
      reducedMotionQuery.removeEventListener('change', syncEnvironment)
      detach()
    }
  }, [rootRef, turbulenceRef, layoutKey])
}

/**
 * Renders gradient headline text where only the single hovered letter lights up
 * with clipped watery blue/cyan caustics and specular highlights.
 */
export default function WaterLetterText({
  lines,
  as = 'span',
  className,
  style,
  'data-testid': testId,
}: WaterLetterTextProps) {
  const rootRef = useRef<HTMLElement | null>(null)
  const turbulenceRef = useRef<SVGFETurbulenceElement | null>(null)
  const reactId = useId()
  const filterId = `hero-water-${reactId.replace(/[^a-zA-Z0-9_-]/g, '')}`
  const layoutKey = lines.join('\n')

  useWaterLetterHover(rootRef, turbulenceRef, layoutKey)

  const setRootRef = useCallback((node: HTMLElement | null) => {
    rootRef.current = node
  }, [])

  const { tokenizedLines, accessibleText } = useMemo(() => tokenizeLines(lines), [lines])

  const Tag = as
  const combinedClassName = className ? `hero-water-root ${className}` : 'hero-water-root'
  const mergedStyle: WaterCssStyle = {
    ...style,
    '--water-filter': `url(#${filterId})`,
  }

  return (
    <Tag
      ref={setRootRef}
      aria-label={accessibleText}
      className={combinedClassName}
      style={mergedStyle}
      data-testid={testId}
    >
      <svg
        aria-hidden="true"
        focusable="false"
        width={0}
        height={0}
        style={{
          position: 'absolute',
          width: 0,
          height: 0,
          overflow: 'hidden',
          pointerEvents: 'none',
        }}
      >
        <defs>
          <filter
            id={filterId}
            x="-15%"
            y="-15%"
            width="130%"
            height="130%"
            colorInterpolationFilters="sRGB"
          >
            <feTurbulence
              ref={turbulenceRef}
              type="fractalNoise"
              baseFrequency="0.024 0.054"
              numOctaves={2}
              seed={7}
              result="noise"
            />
            <feDisplacementMap
              in="SourceGraphic"
              in2="noise"
              scale={7}
              xChannelSelector="R"
              yChannelSelector="G"
              result="wobble"
            />
            <feSpecularLighting
              in="noise"
              surfaceScale={3}
              specularConstant={0.9}
              specularExponent={16}
              lightingColor="#34aadc"
              result="specular"
            >
              <feDistantLight azimuth={45} elevation={55} />
            </feSpecularLighting>
            <feComposite in="specular" in2="SourceAlpha" operator="in" result="clippedSpec" />
            <feBlend in="wobble" in2="clippedSpec" mode="screen" result="waterFill" />
            <feComposite in="waterFill" in2="SourceAlpha" operator="in" />
          </filter>
        </defs>
      </svg>

      <span className="hero-gradient" style={{ display: 'block' }} aria-hidden="true">
        {tokenizedLines.map((tokens, lineIdx) => (
          <Fragment key={lineIdx}>
            {lineIdx > 0 && <br />}
            {tokens.map((token, tokIdx) =>
              token.type === 'space' ? (
                <Fragment key={tokIdx}>{token.raw}</Fragment>
              ) : (
                <span key={tokIdx} style={{ whiteSpace: 'nowrap' }}>
                  {token.chars.map((c) => (
                    <span key={c.index} data-char-index={c.index}>
                      {c.ch}
                    </span>
                  ))}
                </span>
              )
            )}
          </Fragment>
        ))}
      </span>

      <span className="hero-water-overlay" aria-hidden="true">
        {tokenizedLines.map((tokens, lineIdx) => (
          <Fragment key={lineIdx}>
            {lineIdx > 0 && <br />}
            {tokens.map((token, tokIdx) =>
              token.type === 'space' ? (
                <Fragment key={tokIdx}>{token.raw}</Fragment>
              ) : (
                <span key={tokIdx} style={{ whiteSpace: 'nowrap' }}>
                  {token.chars.map((c) => (
                    <span key={c.index} data-water-index={c.index} className="hero-water-char">
                      {c.ch}
                    </span>
                  ))}
                </span>
              )
            )}
          </Fragment>
        ))}
      </span>
    </Tag>
  )
}
