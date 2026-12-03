export interface MaskGlyphRun {
  text: string
  x: number
  y: number
  width: number
  height: number
}

export interface MaskLayoutData {
  width: number
  height: number
  font: string
  letterSpacing: string
  runs: MaskGlyphRun[]
}

/**
 * Extracts exact rendered word positions relative to `headingEl` using DOM `Range`
 * rectangles so wrapped lines at 360px and wide desktop widths match 1:1.
 */
export function extractHeadlineGlyphRuns(headingEl: HTMLElement): MaskLayoutData {
  const rect = headingEl.getBoundingClientRect()
  const cs = window.getComputedStyle(headingEl)
  const fontStyle = cs.fontStyle && cs.fontStyle !== 'normal' ? `${cs.fontStyle} ` : ''
  const font = `${fontStyle}${cs.fontWeight || '800'} ${cs.fontSize || '64px'} ${cs.fontFamily || 'sans-serif'}`
  const letterSpacing = cs.letterSpacing || '0px'
  const isUppercase = cs.textTransform === 'uppercase'
  const isLowercase = cs.textTransform === 'lowercase'

  const runs: MaskGlyphRun[] = []
  const walker = document.createTreeWalker(headingEl, NodeFilter.SHOW_TEXT)
  let current = walker.nextNode()

  while (current) {
    const textNode = current as Text
    const raw = textNode.nodeValue ?? ''
    const wordRegex = /\S+/g
    let match = wordRegex.exec(raw)

    while (match) {
      const range = document.createRange()
      range.setStart(textNode, match.index)
      range.setEnd(textNode, match.index + match[0].length)

      const clientRects = typeof range.getClientRects === 'function' ? range.getClientRects() : null
      const targetRect =
        clientRects && clientRects.length > 0
          ? clientRects[0]!
          : typeof range.getBoundingClientRect === 'function'
            ? range.getBoundingClientRect()
            : null

      if (targetRect && targetRect.width > 0 && targetRect.height > 0) {
        let word = match[0]
        if (isUppercase) word = word.toUpperCase()
        else if (isLowercase) word = word.toLowerCase()

        runs.push({
          text: word,
          x: targetRect.left - rect.left + targetRect.width / 2,
          y: targetRect.top - rect.top + targetRect.height / 2,
          width: targetRect.width,
          height: targetRect.height,
        })
      }

      match = wordRegex.exec(raw)
    }

    current = walker.nextNode()
  }

  return {
    width: Math.max(1, rect.width),
    height: Math.max(1, rect.height),
    font,
    letterSpacing,
    runs,
  }
}

type Canvas2DWithLetterSpacing = CanvasRenderingContext2D & {
  letterSpacing?: string
}

/**
 * Renders an anti-aliased white mask bitmap from `MaskLayoutData` onto `canvas`.
 * Output alpha matches DOM glyph coverage for texture multiplication in WebGL.
 */
export function paintMaskLayoutToCanvas(
  canvas: HTMLCanvasElement,
  layout: MaskLayoutData,
  dpr: number
): boolean {
  const pixelWidth = Math.max(1, Math.round(layout.width * dpr))
  const pixelHeight = Math.max(1, Math.round(layout.height * dpr))

  if (canvas.width !== pixelWidth) canvas.width = pixelWidth
  if (canvas.height !== pixelHeight) canvas.height = pixelHeight

  const ctx = canvas.getContext('2d') as Canvas2DWithLetterSpacing | null
  if (!ctx) return false

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  ctx.clearRect(0, 0, layout.width, layout.height)
  ctx.fillStyle = '#ffffff'
  ctx.font = layout.font
  ctx.textAlign = 'center'
  ctx.textBaseline = 'alphabetic'

  if ('letterSpacing' in ctx) {
    ctx.letterSpacing = layout.letterSpacing
  }

  for (const run of layout.runs) {
    const metrics = ctx.measureText(run.text)
    if (
      typeof metrics.fontBoundingBoxAscent === 'number' &&
      typeof metrics.fontBoundingBoxDescent === 'number'
    ) {
      const boxTop = run.y - run.height / 2
      const halfLeading =
        (run.height - (metrics.fontBoundingBoxAscent + metrics.fontBoundingBoxDescent)) / 2
      ctx.textBaseline = 'alphabetic'
      ctx.fillText(run.text, run.x, boxTop + halfLeading + metrics.fontBoundingBoxAscent)
    } else {
      ctx.textBaseline = 'middle'
      ctx.fillText(run.text, run.x, run.y)
    }
  }

  return true
}

export function renderHeadlineMaskCanvas(
  headingEl: HTMLElement,
  dpr: number,
  targetCanvas?: HTMLCanvasElement
): { canvas: HTMLCanvasElement; layout: MaskLayoutData } | null {
  const layout = extractHeadlineGlyphRuns(headingEl)
  const canvas = targetCanvas ?? document.createElement('canvas')
  const ok = paintMaskLayoutToCanvas(canvas, layout, dpr)
  if (!ok) return null
  return { canvas, layout }
}
