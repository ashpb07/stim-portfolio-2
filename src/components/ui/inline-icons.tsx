'use client'

import type { ComponentType } from 'react'
import {
  Code2,
  Compass,
  Layers,
  Palette,
  Rocket,
  ShieldCheck,
  Sparkles,
  Star,
  Zap,
  type LucideIcon,
} from 'lucide-react'

function makeFlatInlineIcon(Icon: LucideIcon): ComponentType {
  function FlatInlineIcon() {
    return (
      <Icon
        width="100%"
        height="100%"
        stroke="currentColor"
        strokeWidth={1.75}
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
        aria-hidden="true"
      />
    )
  }
  return FlatInlineIcon
}

const FlatZap = makeFlatInlineIcon(Zap)
const FlatCompass = makeFlatInlineIcon(Compass)
const FlatPalette = makeFlatInlineIcon(Palette)
const FlatCode2 = makeFlatInlineIcon(Code2)
const FlatShieldCheck = makeFlatInlineIcon(ShieldCheck)
const FlatRocket = makeFlatInlineIcon(Rocket)
const FlatLayers = makeFlatInlineIcon(Layers)
const FlatSparkles = makeFlatInlineIcon(Sparkles)
const FlatStar = makeFlatInlineIcon(Star)

/** Flat vector-only stroke icons for inline scroll reveal slots */
export const INLINE_REVEAL_ICONS: Record<string, ComponentType> = {
  zap: FlatZap,
  bolt: FlatZap,
  compass: FlatCompass,
  palette: FlatPalette,
  code: FlatCode2,
  'shield-check': FlatShieldCheck,
  shield: FlatShieldCheck,
  verified: FlatShieldCheck,
  rocket: FlatRocket,
  layers: FlatLayers,
  sparkles: FlatSparkles,
  sparkle: FlatSparkles,
  star: FlatStar,
}
