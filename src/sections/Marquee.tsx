'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useReducedMotion } from 'framer-motion'
import FadeIn from '@/components/public/FadeIn'
import {
  getCloudinaryAnimatedVideoUrl,
  getCloudinaryPosterUrl,
  isCloudinaryGifUrl,
  optimizeCloudinaryUrl,
} from '@/lib/media/urls'
import type { PublicMarqueeItem } from '@/lib/services/public-content'

interface MarqueeProps {
  items: PublicMarqueeItem[]
}

function Tile({
  item,
  shouldLoad,
  prefersReduced,
  onError,
}: {
  item: PublicMarqueeItem
  shouldLoad: boolean
  prefersReduced: boolean
  onError: (id: string) => void
}) {
  const [loaded, setLoaded] = useState(false)
  const imgRef = useRef<HTMLImageElement>(null)
  const { asset } = item
  const resolvedAlt = asset.altText || ''
  const isVideoLike = asset.resourceType === 'video' || isCloudinaryGifUrl(asset.url)

  useEffect(() => {
    const el = imgRef.current
    if (el && el.complete && el.naturalWidth > 0) {
      setLoaded(true)
    }
  }, [shouldLoad, asset.url])

  if (!shouldLoad) {
    return <div aria-hidden="true" className="mq-tile-frame" data-marquee-tile={item.id} />
  }

  if (isVideoLike) {
    const posterSrc = asset.posterUrl
      ? optimizeCloudinaryUrl(asset.posterUrl, { width: 420 })
      : getCloudinaryPosterUrl(asset.url, 420)

    if (prefersReduced) {
      const staticSrc = posterSrc ?? optimizeCloudinaryUrl(asset.url, { width: 420 })
      return (
        <div className="mq-tile-frame" data-marquee-tile={item.id}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            ref={imgRef}
            src={staticSrc}
            alt={resolvedAlt}
            width={asset.width ?? 420}
            height={asset.height ?? 270}
            loading="eager"
            decoding="async"
            className="mq-tile"
            style={{ opacity: loaded ? 1 : 0, transition: 'opacity 220ms ease' }}
            onLoad={() => setLoaded(true)}
            onError={() => onError(item.id)}
          />
        </div>
      )
    }

    const videoSrc =
      asset.resourceType === 'video'
        ? optimizeCloudinaryUrl(asset.url, { width: 420 })
        : getCloudinaryAnimatedVideoUrl(asset.url, 420)

    return (
      <div className="mq-tile-frame" data-marquee-tile={item.id}>
        <video
          src={videoSrc}
          poster={posterSrc}
          autoPlay
          muted
          loop
          playsInline
          preload="metadata"
          aria-label={resolvedAlt || 'Showcase video'}
          className="mq-tile"
          style={{ opacity: loaded ? 1 : 0, transition: 'opacity 220ms ease' }}
          onLoadedData={() => setLoaded(true)}
          onError={() => onError(item.id)}
        />
      </div>
    )
  }

  const imageSrc = optimizeCloudinaryUrl(asset.url, { width: 420 })

  return (
    <div className="mq-tile-frame" data-marquee-tile={item.id}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        ref={imgRef}
        src={imageSrc}
        alt={resolvedAlt}
        width={asset.width ?? 420}
        height={asset.height ?? 270}
        loading="eager"
        decoding="async"
        className="mq-tile"
        style={{ opacity: loaded ? 1 : 0, transition: 'opacity 220ms ease' }}
        onLoad={() => setLoaded(true)}
        onError={() => onError(item.id)}
      />
    </div>
  )
}

export default function Marquee({ items }: MarqueeProps) {
  const ref = useRef<HTMLElement>(null)
  const row1Ref = useRef<HTMLDivElement>(null)
  const row2Ref = useRef<HTMLDivElement>(null)
  const metricsRef = useRef({ top: 0, innerHeight: 900 })
  const [inView, setInView] = useState(() => typeof IntersectionObserver === 'undefined')
  const [failedIds, setFailedIds] = useState<Set<string>>(() => new Set())
  const prefersReduced = Boolean(useReducedMotion())

  const handleTileError = useCallback((id: string) => {
    setFailedIds((prev) => {
      if (prev.has(id)) return prev
      const next = new Set(prev)
      next.add(id)
      return next
    })
  }, [])

  const activeItems = useMemo(
    () => items.filter((item) => !failedIds.has(item.id)),
    [items, failedIds]
  )

  useEffect(() => {
    const el = ref.current
    if (!el || inView || typeof IntersectionObserver === 'undefined') {
      return
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setInView(true)
          observer.disconnect()
        }
      },
      { rootMargin: '400px 0px', threshold: 0 }
    )
    observer.observe(el)
    return () => observer.disconnect()
  }, [inView])

  // Precompute section position on resize and update row transforms directly on compositor without scroll setState
  useEffect(() => {
    const el = ref.current
    if (!el || prefersReduced || typeof window === 'undefined') return undefined

    const updateRows = () => {
      const { top, innerHeight } = metricsRef.current
      const delta = (window.scrollY - top + innerHeight) * 0.28 - 200
      if (row1Ref.current) {
        row1Ref.current.style.transform = `translate3d(${delta.toFixed(1)}px, 0, 0)`
      }
      if (row2Ref.current) {
        row2Ref.current.style.transform = `translate3d(${(-delta).toFixed(1)}px, 0, 0)`
      }
    }

    const measure = () => {
      metricsRef.current.top = el.getBoundingClientRect().top + window.scrollY
      metricsRef.current.innerHeight = window.innerHeight || 900
      updateRows()
    }

    measure()
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(measure) : null
    ro?.observe(el)
    window.addEventListener('resize', measure, { passive: true })
    window.addEventListener('scroll', updateRows, { passive: true })
    return () => {
      ro?.disconnect()
      window.removeEventListener('resize', measure)
      window.removeEventListener('scroll', updateRows)
    }
  }, [prefersReduced, activeItems.length])

  if (activeItems.length === 0) {
    return null
  }

  const row1 = activeItems.filter((item) => item.row === 1)
  const row2 = activeItems.filter((item) => item.row === 2)

  // Only duplicate marquee tiles once visible to reduce initial network payload and main-thread decode
  const row1Loop = inView ? [...row1, ...row1] : row1
  const row2Loop = inView ? [...row2, ...row2] : row2

  return (
    <section
      ref={ref}
      data-nav-theme="dark"
      aria-label="Our Work in Motion"
      style={{
        background: 'var(--black)',
        padding: 'clamp(60px,8vw,120px) 0 40px',
        overflow: 'hidden',
      }}
    >
      <FadeIn>
        <div style={{ textAlign: 'center', marginBottom: 48 }}>
          <span className="label">Our Work in Motion</span>
        </div>
      </FadeIn>

      {row1.length > 0 && (
        <div style={{ marginBottom: 12, overflow: 'hidden' }}>
          <div
            ref={row1Ref}
            style={{
              display: 'flex',
              gap: 12,
              width: 'max-content',
              transform: 'translate3d(0px, 0, 0)',
              willChange: prefersReduced ? undefined : 'transform',
            }}
          >
            {row1Loop.map((item, i) => (
              <Tile
                key={`r1-${item.id}-${i}`}
                item={item}
                shouldLoad={inView}
                prefersReduced={prefersReduced}
                onError={handleTileError}
              />
            ))}
          </div>
        </div>
      )}

      {row2.length > 0 && (
        <div style={{ overflow: 'hidden' }}>
          <div
            ref={row2Ref}
            style={{
              display: 'flex',
              gap: 12,
              width: 'max-content',
              transform: 'translate3d(0px, 0, 0)',
              willChange: prefersReduced ? undefined : 'transform',
            }}
          >
            {row2Loop.map((item, i) => (
              <Tile
                key={`r2-${item.id}-${i}`}
                item={item}
                shouldLoad={inView}
                prefersReduced={prefersReduced}
                onError={handleTileError}
              />
            ))}
          </div>
        </div>
      )}
    </section>
  )
}
