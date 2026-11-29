'use client'

import { useEffect, useRef, useState, type CSSProperties } from 'react'
import Image from 'next/image'
import type { ResolvedMediaAsset } from '@/lib/services/public-content'
import { optimizeCloudinaryUrl } from '@/lib/media/urls'

interface MediaRendererProps {
  asset: ResolvedMediaAsset
  alt?: string
  className?: string
  style?: CSSProperties
  width?: number
  height?: number
  priority?: boolean
}

export default function MediaRenderer({
  asset,
  alt,
  className,
  style,
  width = 1280,
  height = 800,
  priority = false,
}: MediaRendererProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const [visible, setVisible] = useState(
    () => priority || asset.resourceType !== 'video' || typeof IntersectionObserver === 'undefined'
  )

  useEffect(() => {
    if (visible) return
    const el = containerRef.current
    if (!el) return
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setVisible(true)
          observer.disconnect()
        }
      },
      { rootMargin: '200px' }
    )
    observer.observe(el)
    return () => observer.disconnect()
  }, [visible])

  const resolvedAlt = alt ?? asset.altText ?? ''

  if (asset.resourceType === 'video') {
    const videoSrc = optimizeCloudinaryUrl(asset.url, { width: 1280 })
    const posterSrc = asset.posterUrl
      ? optimizeCloudinaryUrl(asset.posterUrl, { width: 1280 })
      : undefined

    return (
      <div
        ref={containerRef}
        className={className}
        style={{
          position: 'relative',
          overflow: 'hidden',
          background: '#0d0d10',
          ...style,
        }}
      >
        {visible ? (
          <video
            src={videoSrc}
            poster={posterSrc}
            controls
            playsInline
            preload="metadata"
            aria-label={resolvedAlt || 'Showcase video'}
            style={{
              width: '100%',
              height: '100%',
              objectFit: 'cover',
              display: 'block',
            }}
          >
            {asset.captionsUrl ? (
              <track kind="captions" src={asset.captionsUrl} srcLang="en" label="English" default />
            ) : null}
          </video>
        ) : (
          <div
            aria-label={resolvedAlt || 'Video loading'}
            style={{
              width: '100%',
              height: '100%',
              minHeight: 200,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: 'rgba(255,255,255,0.4)',
              fontSize: 13,
            }}
          >
            Loading video…
          </div>
        )}
      </div>
    )
  }

  const optimizedSrc = optimizeCloudinaryUrl(asset.url, { width })

  return (
    <Image
      src={optimizedSrc}
      alt={resolvedAlt}
      width={asset.width ?? width}
      height={asset.height ?? height}
      unoptimized
      loading={priority ? 'eager' : 'lazy'}
      className={className}
      style={style}
    />
  )
}
