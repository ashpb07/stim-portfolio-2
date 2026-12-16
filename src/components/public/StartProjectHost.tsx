'use client'

import { useCallback, useEffect, useRef, useState, type ComponentType } from 'react'
import { registerStartProjectHost } from '@/lib/start-project/controller'
import {
  INITIAL_START_PROJECT_DRAFT,
  START_PROJECT_HASH,
  type StartProjectDraft,
} from '@/lib/start-project/steps'
import type { StartProjectDialogProps } from '@/components/public/StartProjectDialog'

interface StartProjectHostProps {
  serviceTitles?: string[]
  tagline?: string
}

let cachedDialogPromise: Promise<ComponentType<StartProjectDialogProps>> | null = null
let cachedDialogComponent: ComponentType<StartProjectDialogProps> | null = null

function loadStartProjectDialog(): Promise<ComponentType<StartProjectDialogProps>> {
  if (cachedDialogComponent) {
    return Promise.resolve(cachedDialogComponent)
  }
  if (!cachedDialogPromise) {
    cachedDialogPromise = import('@/components/public/StartProjectDialog').then((mod) => {
      cachedDialogComponent = mod.default
      return mod.default
    })
  }
  return cachedDialogPromise
}

export default function StartProjectHost({
  serviceTitles = [],
  tagline = 'Build. Scale. Grow.',
}: StartProjectHostProps) {
  const [DialogComponent, setDialogComponent] =
    useState<ComponentType<StartProjectDialogProps> | null>(() => cachedDialogComponent)
  const [open, setOpen] = useState(false)
  const [triggerEl, setTriggerEl] = useState<HTMLElement | null>(null)
  const [draft, setDraft] = useState<StartProjectDraft>(INITIAL_START_PROJECT_DRAFT)
  const [stepState, setStepState] = useState({ currentStep: 0, maxReachedStep: 0 })
  const [submitted, setSubmitted] = useState(false)
  const [formToken, setFormToken] = useState('')
  const mountedRef = useRef(true)

  const preload = useCallback(() => {
    void loadStartProjectDialog().then((comp) => {
      if (mountedRef.current) {
        setDialogComponent(() => comp)
      }
    })
  }, [])

  const openDialog = useCallback((sourceTrigger: HTMLElement | null) => {
    setTriggerEl(sourceTrigger)
    if (typeof window !== 'undefined' && window.location.hash !== START_PROJECT_HASH) {
      window.history.replaceState(null, '', START_PROJECT_HASH)
    }
    void loadStartProjectDialog().then((comp) => {
      if (!mountedRef.current) return
      setDialogComponent(() => comp)
      setOpen(true)
    })
  }, [])

  const closeDialog = useCallback(() => {
    setOpen(false)
    if (typeof window !== 'undefined' && window.location.hash === START_PROJECT_HASH) {
      window.history.replaceState(null, '', window.location.pathname + window.location.search)
    }
    if (submitted) {
      setDraft(INITIAL_START_PROJECT_DRAFT)
      setStepState({ currentStep: 0, maxReachedStep: 0 })
      setSubmitted(false)
      setFormToken('')
    }
  }, [submitted])

  const discardAndClose = useCallback(() => {
    setOpen(false)
    if (typeof window !== 'undefined' && window.location.hash === START_PROJECT_HASH) {
      window.history.replaceState(null, '', window.location.pathname + window.location.search)
    }
    setDraft(INITIAL_START_PROJECT_DRAFT)
    setStepState({ currentStep: 0, maxReachedStep: 0 })
    setSubmitted(false)
    setFormToken('')
  }, [])

  useEffect(() => {
    mountedRef.current = true
    const unregister = registerStartProjectHost({
      open: openDialog,
      preload,
    })

    if (typeof window !== 'undefined' && window.location.hash === START_PROJECT_HASH) {
      window.requestAnimationFrame(() => {
        if (mountedRef.current) {
          openDialog(null)
        }
      })
    }

    const handleHashChange = () => {
      if (window.location.hash === START_PROJECT_HASH) {
        openDialog(null)
      } else {
        setOpen(false)
      }
    }
    window.addEventListener('hashchange', handleHashChange)

    // Preload lazily on first idle after page load without competing with initial render/LCP
    let idleId: number | null = null
    let timerId: number | null = null
    const schedulePreload = () => {
      if (typeof window.requestIdleCallback === 'function') {
        idleId = window.requestIdleCallback(preload, { timeout: 3000 })
      } else {
        timerId = window.setTimeout(preload, 2000)
      }
    }
    if (document.readyState === 'complete') {
      schedulePreload()
    } else {
      window.addEventListener('load', schedulePreload, { once: true })
    }

    return () => {
      mountedRef.current = false
      unregister()
      window.removeEventListener('hashchange', handleHashChange)
      window.removeEventListener('load', schedulePreload)
      if (idleId !== null && typeof window.cancelIdleCallback === 'function') {
        window.cancelIdleCallback(idleId)
      }
      if (timerId !== null) {
        window.clearTimeout(timerId)
      }
    }
  }, [openDialog, preload])

  if (!DialogComponent) {
    return null
  }

  return (
    <DialogComponent
      open={open}
      tagline={tagline}
      serviceTitles={serviceTitles}
      draft={draft}
      onDraftChange={setDraft}
      currentStep={stepState.currentStep}
      maxReachedStep={stepState.maxReachedStep}
      onStepStateChange={setStepState}
      submitted={submitted}
      onSubmittedChange={setSubmitted}
      formToken={formToken}
      onFormTokenChange={setFormToken}
      triggerEl={triggerEl}
      onClose={closeDialog}
      onDiscard={discardAndClose}
    />
  )
}
