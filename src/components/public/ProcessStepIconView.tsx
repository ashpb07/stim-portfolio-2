import {
  Code2,
  Compass,
  Layers,
  Palette,
  Rocket,
  ShieldCheck,
  Sparkles,
  Zap,
  type LucideIcon,
} from 'lucide-react'
import type { ProcessStepIcon } from '@/db/schema'

export const PROCESS_ICON_META: Record<ProcessStepIcon, { label: string; Icon: LucideIcon }> = {
  compass: { label: 'Discovery (Compass)', Icon: Compass },
  layers: { label: 'Architecture (Layers)', Icon: Layers },
  palette: { label: 'Design (Palette)', Icon: Palette },
  code: { label: 'Development (Code)', Icon: Code2 },
  'shield-check': { label: 'Testing & QA (Shield)', Icon: ShieldCheck },
  rocket: { label: 'Launch (Rocket)', Icon: Rocket },
  sparkles: { label: 'Polish & AI (Sparkles)', Icon: Sparkles },
  zap: { label: 'Speed & Sprints (Zap)', Icon: Zap },
}

export default function ProcessStepIconView({
  icon,
  size = 18,
}: {
  icon: ProcessStepIcon
  size?: number
}) {
  const entry = PROCESS_ICON_META[icon] ?? PROCESS_ICON_META.compass
  const Icon = entry.Icon
  return <Icon size={size} strokeWidth={1.85} aria-hidden="true" />
}
