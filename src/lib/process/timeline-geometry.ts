export interface CardBox {
  left: number
  top: number
  right: number
  bottom: number
  width: number
  height: number
}

export interface ConnectorSegment {
  id: string
  path: string
  endX: number
  endY: number
  length: number
}

/**
 * Builds an orthogonal rounded SVG elbow connector from the end edge of bar `i`
 * to the start edge of bar `i + 1`. Handles both forward gaps and overlap handoffs
 * (e.g. Week 1-2 -> Week 2-4) by routing cleanly through the inter-row gutter.
 */
export function buildConnectorPath(
  from: CardBox,
  to: CardBox,
  listWidth: number,
  radius = 6
): Omit<ConnectorSegment, 'id'> {
  const x1 = from.right
  const y1 = from.top + from.height * 0.5
  const x2 = to.left
  const y2 = to.top + to.height * 0.5
  const midY = (from.bottom + to.top) * 0.5

  if (x2 >= x1 + 20) {
    const midX = (x1 + x2) * 0.5
    const r = Math.min(radius, (midX - x1) * 0.5, Math.abs(y2 - y1) * 0.5)
    const dirY = y2 >= y1 ? 1 : -1
    const path = [
      `M ${x1.toFixed(1)} ${y1.toFixed(1)}`,
      `H ${(midX - r).toFixed(1)}`,
      `Q ${midX.toFixed(1)} ${y1.toFixed(1)} ${midX.toFixed(1)} ${(y1 + dirY * r).toFixed(1)}`,
      `V ${(y2 - dirY * r).toFixed(1)}`,
      `Q ${midX.toFixed(1)} ${y2.toFixed(1)} ${(midX + r).toFixed(1)} ${y2.toFixed(1)}`,
      `H ${x2.toFixed(1)}`,
    ].join(' ')
    const len = Math.abs(x2 - x1) + Math.abs(y2 - y1)
    return { path, endX: x2, endY: y2, length: Math.max(24, Math.ceil(len)) }
  }

  // Overlap or tight handoff: jog slightly right, route back through row gap cleanly, enter start edge
  const outX = Math.min(listWidth - 4, x1 + 10)
  const inX = Math.max(4, x2 - 10)
  const r1 = Math.min(radius, Math.max(2, Math.abs(midY - y1) * 0.45), Math.abs(outX - x1))
  const r2 = Math.min(radius, Math.max(2, Math.abs(y2 - midY) * 0.45), Math.abs(x2 - inX))

  const path = [
    `M ${x1.toFixed(1)} ${y1.toFixed(1)}`,
    `H ${(outX - r1).toFixed(1)}`,
    `Q ${outX.toFixed(1)} ${y1.toFixed(1)} ${outX.toFixed(1)} ${(y1 + r1).toFixed(1)}`,
    `V ${(midY - r1).toFixed(1)}`,
    `Q ${outX.toFixed(1)} ${midY.toFixed(1)} ${(outX - r1).toFixed(1)} ${midY.toFixed(1)}`,
    `H ${(inX + r2).toFixed(1)}`,
    `Q ${inX.toFixed(1)} ${midY.toFixed(1)} ${inX.toFixed(1)} ${(midY + r2).toFixed(1)}`,
    `V ${(y2 - r2).toFixed(1)}`,
    `Q ${inX.toFixed(1)} ${y2.toFixed(1)} ${(inX + r2).toFixed(1)} ${y2.toFixed(1)}`,
    `H ${x2.toFixed(1)}`,
  ].join(' ')

  const len =
    Math.abs(outX - x1) +
    Math.abs(midY - y1) +
    Math.abs(outX - inX) +
    Math.abs(y2 - midY) +
    Math.abs(x2 - inX)

  return { path, endX: x2, endY: y2, length: Math.max(24, Math.ceil(len)) }
}
