type HostHandlers = {
  open: (triggerEl: HTMLElement | null) => void
  preload: () => void
}

let activeHost: HostHandlers | null = null
let pendingPreload = false
let pendingTrigger: HTMLElement | null | undefined

export function registerStartProjectHost(handlers: HostHandlers): () => void {
  activeHost = handlers
  if (pendingPreload) {
    pendingPreload = false
    handlers.preload()
  }
  if (pendingTrigger !== undefined) {
    const trigger = pendingTrigger
    pendingTrigger = undefined
    handlers.open(trigger)
  }
  return () => {
    if (activeHost === handlers) {
      activeHost = null
    }
  }
}

export function preloadStartProjectDialog(): void {
  if (activeHost) {
    activeHost.preload()
    return
  }
  pendingPreload = true
}

export function openStartProjectDialog(triggerEl?: HTMLElement | null): void {
  if (activeHost) {
    activeHost.open(triggerEl ?? null)
    return
  }
  pendingTrigger = triggerEl ?? null
}
