'use client'

import { useEffect, useRef, type RefObject } from 'react'
import {
  DEFAULT_ACCENT_BLUE_HEX,
  DEFAULT_FLUID_CONFIG,
  computeSplatParams,
  createBlueFluidPalette,
  sampleBlueDyeColor,
} from '@/lib/fluid/config'
import { createFluidEngine, type FluidEngine } from '@/lib/fluid/engine'
import { renderHeadlineMaskCanvas } from '@/lib/fluid/text-mask'

export interface FluidCanvasLayerProps {
  wrapRef: RefObject<HTMLDivElement | null>
  headingRef: RefObject<HTMLHeadingElement | null>
  layoutKey: string
  onWebGLUnavailable: () => void
}

export default function FluidCanvasLayer({
  wrapRef,
  headingRef,
  layoutKey,
  onWebGLUnavailable,
}: FluidCanvasLayerProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const fallbackCalledRef = useRef(false)

  useEffect(() => {
    const wrap = wrapRef.current
    const heading = headingRef.current
    const canvas = canvasRef.current
    if (!wrap || !heading || !canvas || typeof window === 'undefined') return

    const hoverNone = window.matchMedia('(hover: none)')
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)')
    if (hoverNone.matches || reducedMotion.matches) return

    const config = DEFAULT_FLUID_CONFIG
    const accentCss =
      window.getComputedStyle(wrap).getPropertyValue('--accent').trim() || DEFAULT_ACCENT_BLUE_HEX
    const palette = createBlueFluidPalette(accentCss)
    const maskCanvas = document.createElement('canvas')

    const syncCanvasSizeAndMask = (): { width: number; height: number; dpr: number } | null => {
      const rect = heading.getBoundingClientRect()
      if (rect.width < 2 || rect.height < 2) return null
      const dpr = Math.min(window.devicePixelRatio || 1, config.maxDpr)
      const pixelW = Math.max(1, Math.round(rect.width * dpr))
      const pixelH = Math.max(1, Math.round(rect.height * dpr))
      if (canvas.width !== pixelW) canvas.width = pixelW
      if (canvas.height !== pixelH) canvas.height = pixelH
      renderHeadlineMaskCanvas(heading, dpr, maskCanvas)
      return { width: rect.width, height: rect.height, dpr }
    }

    const triggerFallback = () => {
      if (fallbackCalledRef.current) return
      fallbackCalledRef.current = true
      wrap.dataset.fluidEngine = 'css'
      wrap.dataset.fluidState = 'fallback'
      onWebGLUnavailable()
    }

    const initialSize = syncCanvasSizeAndMask()
    if (!initialSize) {
      triggerFallback()
      return
    }

    let engine: FluidEngine | null = createFluidEngine(canvas, maskCanvas, config, palette)
    if (!engine) {
      triggerFallback()
      return
    }

    wrap.dataset.fluidEngine = engine.isWebGL2 ? 'webgl2' : 'webgl1'
    wrap.dataset.fluidState = 'idle'
    wrap.dataset.fluidScale = '1'
    delete wrap.dataset.fluidFallback

    let rafId: number | null = null
    let lastNow = 0
    let dyeEnergy = 0
    let velocityEnergy = 0
    let isVisible = true
    let isHidden = document.hidden
    let qualityScale = 1
    let slowFrameCount = 0
    let activeFrameCount = 0
    let pathTonePhase = 0.15
    let lastPointer: { x: number; y: number; time: number } | null = null
    let contextLost = false

    const stopLoop = () => {
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId)
        rafId = null
      }
      lastNow = 0
      slowFrameCount = 0
      activeFrameCount = 0
    }

    const shouldRun = () =>
      !contextLost &&
      isVisible &&
      !isHidden &&
      !hoverNone.matches &&
      !reducedMotion.matches &&
      dyeEnergy > config.idleThreshold

    const tick = (now: number) => {
      rafId = null
      if (!engine || !shouldRun()) {
        if (engine && !contextLost && dyeEnergy <= config.idleThreshold) {
          dyeEnergy = 0
          velocityEnergy = 0
          engine.clear()
          wrap.dataset.fluidState = 'idle'
        }
        lastNow = 0
        return
      }

      const rawDeltaMs = lastNow > 0 ? now - lastNow : 16.67
      lastNow = now
      const dt = Math.min(0.033, Math.max(0.004, rawDeltaMs / 1000))
      const wallDt = Math.min(0.1, Math.max(0.004, rawDeltaMs / 1000))

      activeFrameCount += 1
      if (activeFrameCount > 4 && rawDeltaMs < 250) {
        const currentFps = 1000 / Math.max(1, rawDeltaMs)
        if (currentFps < config.fpsScaleDownThreshold) {
          slowFrameCount += 1
          if (slowFrameCount >= 12 && qualityScale > 0.5) {
            qualityScale = qualityScale > 0.75 ? 0.75 : 0.5
            slowFrameCount = 0
            wrap.dataset.fluidScale = String(qualityScale)
            const sized = syncCanvasSizeAndMask()
            if (sized) engine.resize(maskCanvas, qualityScale)
          }
        } else {
          slowFrameCount = 0
        }
      }

      engine.step(dt)
      engine.render()

      dyeEnergy *= Math.exp(-config.dyeDissipation * wallDt)
      velocityEnergy *= Math.exp(-config.velocityDissipation * wallDt)

      if (dyeEnergy <= config.idleThreshold) {
        dyeEnergy = 0
        velocityEnergy = 0
        engine.clear()
        wrap.dataset.fluidState = 'idle'
        lastNow = 0
        return
      }

      rafId = window.requestAnimationFrame(tick)
    }

    const ensureRunning = () => {
      if (rafId === null && shouldRun()) {
        wrap.dataset.fluidState = 'active'
        rafId = window.requestAnimationFrame(tick)
      }
    }

    const handlePointerMove = (e: PointerEvent) => {
      if (e.pointerType === 'touch' || !engine || contextLost) return
      if (hoverNone.matches || reducedMotion.matches) return

      const rect = heading.getBoundingClientRect()
      if (rect.width < 2 || rect.height < 2) return

      const now = e.timeStamp || performance.now()
      const localX = e.clientX - rect.left
      const localY = e.clientY - rect.top
      const uvX = Math.min(1, Math.max(0, localX / rect.width))
      const uvY = Math.min(1, Math.max(0, 1 - localY / rect.height))

      let dx = 0
      let dy = 0
      let speedPxPerSec = 400
      if (lastPointer) {
        dx = localX - lastPointer.x
        dy = localY - lastPointer.y
        const dtSec = Math.max(0.008, (now - lastPointer.time) / 1000)
        const dist = Math.hypot(dx, dy)
        speedPxPerSec = dist / dtSec
        pathTonePhase = (pathTonePhase + dist * 0.0022) % 1
      } else {
        dx = 18
        dy = -10
        pathTonePhase = (pathTonePhase + 0.18) % 1
      }
      lastPointer = { x: localX, y: localY, time: now }

      const splatParams = computeSplatParams(speedPxPerSec, config)
      const [r, g, b] = sampleBlueDyeColor(pathTonePhase, splatParams.speedFactor, palette)
      const velX = (dx / rect.height) * config.splatForce
      const velY = -(dy / rect.height) * config.splatForce

      engine.splat(
        uvX,
        uvY,
        velX,
        velY,
        [r * splatParams.dyeGain, g * splatParams.dyeGain, b * splatParams.dyeGain],
        splatParams.gaussianRadius
      )

      dyeEnergy = Math.min(1.2, Math.max(dyeEnergy, 0.3) + splatParams.dyeGain * 0.45)
      velocityEnergy = Math.min(1.5, Math.max(velocityEnergy, 0.25) + Math.hypot(dx, dy) * 0.02)
      ensureRunning()
    }

    const handlePointerLeave = () => {
      lastPointer = null
    }

    const rebuildMaskAndResize = () => {
      if (!engine || contextLost) return
      const sized = syncCanvasSizeAndMask()
      if (sized) {
        engine.resize(maskCanvas, qualityScale)
        if (dyeEnergy > config.idleThreshold) {
          engine.render()
        }
      }
    }

    const handleContextLost = (e: Event) => {
      e.preventDefault()
      contextLost = true
      stopLoop()
    }

    const handleContextRestored = () => {
      contextLost = false
      const sized = syncCanvasSizeAndMask()
      if (!sized) {
        triggerFallback()
        return
      }
      engine?.dispose()
      engine = createFluidEngine(canvas, maskCanvas, config, palette)
      if (!engine) {
        triggerFallback()
        return
      }
      wrap.dataset.fluidEngine = engine.isWebGL2 ? 'webgl2' : 'webgl1'
      wrap.dataset.fluidState = 'idle'
    }

    const handleVisibilityChange = () => {
      isHidden = document.hidden
      if (isHidden) stopLoop()
      else ensureRunning()
    }

    const intersectionObserver = new IntersectionObserver(
      (entries) => {
        const entry = entries[0]
        if (!entry) return
        isVisible = entry.isIntersecting
        if (!isVisible) stopLoop()
        else ensureRunning()
      },
      { threshold: 0.01 }
    )
    intersectionObserver.observe(wrap)

    const resizeObserver = new ResizeObserver(() => {
      rebuildMaskAndResize()
    })
    resizeObserver.observe(heading)

    const fonts = document.fonts
    const handleFontsDone = () => rebuildMaskAndResize()
    void fonts?.ready.then(() => {
      rebuildMaskAndResize()
    })
    fonts?.addEventListener('loadingdone', handleFontsDone)

    wrap.addEventListener('pointermove', handlePointerMove, { passive: true })
    wrap.addEventListener('pointerleave', handlePointerLeave)
    wrap.addEventListener('pointercancel', handlePointerLeave)
    canvas.addEventListener('webglcontextlost', handleContextLost)
    canvas.addEventListener('webglcontextrestored', handleContextRestored)
    document.addEventListener('visibilitychange', handleVisibilityChange)
    window.addEventListener('resize', rebuildMaskAndResize)

    return () => {
      stopLoop()
      wrap.removeEventListener('pointermove', handlePointerMove)
      wrap.removeEventListener('pointerleave', handlePointerLeave)
      wrap.removeEventListener('pointercancel', handlePointerLeave)
      canvas.removeEventListener('webglcontextlost', handleContextLost)
      canvas.removeEventListener('webglcontextrestored', handleContextRestored)
      document.removeEventListener('visibilitychange', handleVisibilityChange)
      window.removeEventListener('resize', rebuildMaskAndResize)
      fonts?.removeEventListener('loadingdone', handleFontsDone)
      resizeObserver.disconnect()
      intersectionObserver.disconnect()
      engine?.dispose()
      engine = null
    }
  }, [wrapRef, headingRef, layoutKey, onWebGLUnavailable])

  return (
    <canvas
      ref={canvasRef}
      className="hero-fluid-canvas"
      aria-hidden="true"
      data-testid="hero-fluid-canvas"
    />
  )
}
