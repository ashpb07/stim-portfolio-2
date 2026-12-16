'use client'

import type { CSSProperties, MouseEvent, ReactNode } from 'react'
import { openStartProjectDialog, preloadStartProjectDialog } from '@/lib/start-project/controller'

export interface StartProjectTriggerProps {
  href?: string
  className?: string
  style?: CSSProperties
  ariaLabel?: string
  children: ReactNode
  onBeforeOpen?: () => void
}

export default function StartProjectTrigger({
  href = '#contact',
  className,
  style,
  ariaLabel,
  children,
  onBeforeOpen,
}: StartProjectTriggerProps) {
  const handleClick = (event: MouseEvent<HTMLAnchorElement>) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) {
      return
    }
    event.preventDefault()
    const triggerEl = event.currentTarget
    onBeforeOpen?.()
    openStartProjectDialog(triggerEl)
  }

  return (
    <a
      href={href}
      className={className}
      style={style}
      aria-label={ariaLabel}
      onPointerEnter={preloadStartProjectDialog}
      onFocus={preloadStartProjectDialog}
      onClick={handleClick}
    >
      {children}
    </a>
  )
}
