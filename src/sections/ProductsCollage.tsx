'use client'

import { memo, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import Link from 'next/link'
import {
  motion,
  useMotionValue,
  useReducedMotion,
  useSpring,
  useTransform,
  type MotionValue,
} from 'framer-motion'
import { ArrowRight } from 'lucide-react'
import SectionHeading from '@/components/public/SectionHeading'
import { buildCloudinaryPortraitSrcSet } from '@/lib/media/transforms'
import {
  PRODUCTS_COLUMN_SPECS,
  PRODUCTS_FLANK_SCALE_START,
  PRODUCTS_HEADING_OFFSET_PX,
  PRODUCTS_MOBILE_MAX_IMAGES,
  PRODUCTS_SCROLL_TRACK_DESKTOP_VH,
  PRODUCTS_SPRING,
  assignCollageSlots,
  clamp01,
  smootherstep,
  type CollageColumnSpec,
  type ResolvedCollageSlot,
} from '@/lib/products/collage-motion'
import type { PublicProductCollageItem } from '@/lib/services/public-content'

function sanitizeCtaHref(rawHref: string): string {
  const trimmed = rawHref.trim()
  if (/^(#|\/(?!\/)|https:\/\/)/.test(trimmed)) return trimmed
  return '#contact'
}

interface CollagePhotoCardProps {
  item: PublicProductCollageItem
}

const CollagePhotoCardContent = memo(function CollagePhotoCardContent({
  item,
}: CollagePhotoCardProps) {
  const { src, srcSet, isCloudinary } = useMemo(
    () => buildCloudinaryPortraitSrcSet(item.url, 360),
    [item.url]
  )
  const alt = item.altText.trim() || item.projectTitle
  const imgWidth = isCloudinary ? 360 : (item.width ?? 360)
  const imgHeight = isCloudinary ? 480 : (item.height ?? 480)

  const media = (
    <>
      {/* eslint-disable-next-line @next/next/no-img-element -- Direct Cloudinary smart-crop (c_fill,g_auto,ar_3:4,f_auto) 1x/2x srcset without _next/image proxy */}
      <img
        src={src}
        srcSet={srcSet}
        sizes="(max-width: 767px) 42vw, 13vw"
        alt={alt}
        width={imgWidth}
        height={imgHeight}
        loading="lazy"
        decoding="async"
        className="products-card-img"
      />
      {item.projectSlug && (
        <span className="products-card-label" aria-hidden="true">
          {item.projectTitle}
        </span>
      )}
    </>
  )

  if (item.projectSlug) {
    return (
      <Link
        href={`/projects/${item.projectSlug}`}
        className="products-card-link"
        aria-label={item.projectTitle}
      >
        {media}
      </Link>
    )
  }

  return <div className="products-card-frame">{media}</div>
})

const DesktopSlotCard = memo(function DesktopSlotCard({ slot }: { slot: ResolvedCollageSlot }) {
  if (!slot.item) {
    return (
      <div className="products-card-wrap">
        <div className="products-placeholder-card" aria-hidden="true" />
      </div>
    )
  }

  return (
    <div className="products-card-wrap products-photo-card">
      <CollagePhotoCardContent item={slot.item} />
    </div>
  )
})

const DesktopCollageColumn = memo(function DesktopCollageColumn({
  colSpec,
  slots,
  smoothProgress,
  centerOpacity,
  instantFlank,
}: {
  colSpec: CollageColumnSpec
  slots: ResolvedCollageSlot[]
  smoothProgress: MotionValue<number>
  centerOpacity: MotionValue<number>
  instantFlank: boolean
}) {
  const colSpan = Math.max(0.01, colSpec.progressEnd - colSpec.progressStart)

  // Single combined compositor transform (translate3d + optional flank scale) per column wrapper
  const colTransform = useTransform(smoothProgress, (p) => {
    const t = smootherstep((p - colSpec.progressStart) / colSpan)
    const y = colSpec.yStartPx + (colSpec.yEndPx - colSpec.yStartPx) * t
    if (colSpec.isCenter) {
      return `translate3d(0px, ${y.toFixed(2)}px, 0)`
    }
    const s = PRODUCTS_FLANK_SCALE_START + (1 - PRODUCTS_FLANK_SCALE_START) * smootherstep(p / 0.92)
    return `translate3d(0px, ${y.toFixed(2)}px, 0) scale(${s.toFixed(4)})`
  })

  const staticStyle: CSSProperties = {
    paddingTop: colSpec.topOffsetPx,
    transform: `translate3d(0px, ${colSpec.yEndPx}px, 0)`,
    opacity: colSpec.isCenter ? 0 : 1,
    pointerEvents: colSpec.isCenter ? 'none' : undefined,
  }

  return (
    <motion.div
      className={colSpec.isCenter ? 'products-col products-col-center' : 'products-col'}
      data-col-role={colSpec.role}
      aria-hidden={colSpec.isCenter && instantFlank ? true : undefined}
      style={
        instantFlank
          ? staticStyle
          : {
              paddingTop: colSpec.topOffsetPx,
              transform: colTransform,
              opacity: colSpec.isCenter ? centerOpacity : 1,
            }
      }
    >
      {slots.map((slot) => (
        <DesktopSlotCard key={slot.id} slot={slot} />
      ))}
    </motion.div>
  )
})

interface ProductsCollageProps {
  title?: string
  subtitle?: string
  ctaLabel?: string
  ctaHref?: string
  items: PublicProductCollageItem[]
}

function ProductsCollageTrack({
  title = 'Products we offer',
  subtitle = '',
  ctaLabel = 'Start a Project',
  ctaHref = '#contact',
  items,
}: ProductsCollageProps) {
  const trackRef = useRef<HTMLElement>(null)
  const mobileGridRef = useRef<HTMLDivElement>(null)
  const predecodedRef = useRef(false)
  const isMobileRef = useRef(false)
  const metricsRef = useRef({
    desktopStartY: 0,
    desktopSpan: 1,
    mobileStartY: 0,
    mobileSpan: 1,
  })
  const prefersReduced = useReducedMotion()
  const [isMobile, setIsMobile] = useState(false)

  useEffect(() => {
    if (typeof window === 'undefined') return undefined
    const mq = window.matchMedia('(max-width: 767px)')
    const sync = () => {
      isMobileRef.current = mq.matches
      setIsMobile(mq.matches)
    }
    sync()
    mq.addEventListener('change', sync)
    return () => mq.removeEventListener('change', sync)
  }, [])

  const instantFlank = Boolean(prefersReduced)

  const desktopRawProgress = useMotionValue(0)
  const desktopSmooth = useSpring(desktopRawProgress, PRODUCTS_SPRING)
  const staticFlank = useMotionValue(1)
  const desktopProgress = instantFlank ? staticFlank : desktopSmooth

  const mobileRawProgress = useMotionValue(0)
  const mobileSmooth = useSpring(mobileRawProgress, PRODUCTS_SPRING)

  // Precompute section geometry on mount & resize; scroll loop reads only cached numbers (no getBoundingClientRect)
  useEffect(() => {
    if (typeof window === 'undefined' || instantFlank) return undefined
    const trackEl = trackRef.current
    if (!trackEl) return undefined

    const updateProgressFromCachedGeometry = () => {
      const sy = window.scrollY
      const m = metricsRef.current
      if (!isMobileRef.current) {
        desktopRawProgress.set(clamp01((sy - m.desktopStartY) / m.desktopSpan))
      } else {
        mobileRawProgress.set(clamp01((sy - m.mobileStartY) / m.mobileSpan))
      }
    }

    const measureGeometry = () => {
      const sy = window.scrollY
      const vh = window.innerHeight || 900
      const trackRect = trackEl.getBoundingClientRect()
      metricsRef.current.desktopStartY = trackRect.top + sy
      metricsRef.current.desktopSpan = Math.max(1, trackRect.height - vh)

      const mobEl = mobileGridRef.current
      if (mobEl) {
        const mobRect = mobEl.getBoundingClientRect()
        const mobAbsTop = mobRect.top + sy
        metricsRef.current.mobileStartY = mobAbsTop - vh
        metricsRef.current.mobileSpan = Math.max(1, mobRect.height + vh)
      }
      updateProgressFromCachedGeometry()
    }

    measureGeometry()

    const resizeObserver =
      typeof ResizeObserver !== 'undefined' ? new ResizeObserver(measureGeometry) : null
    resizeObserver?.observe(trackEl)
    if (document.body) resizeObserver?.observe(document.body)

    window.addEventListener('resize', measureGeometry, { passive: true })
    window.addEventListener('scroll', updateProgressFromCachedGeometry, { passive: true })

    return () => {
      resizeObserver?.disconnect()
      window.removeEventListener('resize', measureGeometry)
      window.removeEventListener('scroll', updateProgressFromCachedGeometry)
    }
  }, [desktopRawProgress, mobileRawProgress, instantFlank])

  // Gate will-change and pre-decode visible images before entering stage (zero React scroll re-renders)
  useEffect(() => {
    const el = trackRef.current
    if (!el || typeof IntersectionObserver === 'undefined') return undefined

    const activeObserver = new IntersectionObserver(
      (entries) => {
        const entry = entries[0]
        if (!entry) return
        el.setAttribute('data-active', entry.isIntersecting ? 'true' : 'false')
      },
      { rootMargin: '240px 0px' }
    )
    activeObserver.observe(el)

    const predecodeObserver = new IntersectionObserver(
      (entries) => {
        if (!entries.some((e) => e.isIntersecting) || predecodedRef.current) return
        predecodedRef.current = true
        predecodeObserver.disconnect()

        const selector = isMobile ? '.products-mobile-grid img' : '.products-desktop-grid img'
        const imgs = el.querySelectorAll<HTMLImageElement>(selector)
        imgs.forEach((img) => {
          if (img.loading === 'lazy') img.loading = 'eager'
          if (typeof img.decode === 'function') {
            void img.decode().catch(() => {})
          }
        })
      },
      { rootMargin: '1200px 0px' }
    )
    predecodeObserver.observe(el)

    return () => {
      activeObserver.disconnect()
      predecodeObserver.disconnect()
    }
  }, [isMobile])

  const mobileLeftTransform = useTransform(mobileSmooth, (p) => {
    const y = 6 + (-14 - 6) * smootherstep(p)
    return `translate3d(0px, ${y.toFixed(2)}px, 0)`
  })
  const mobileRightTransform = useTransform(mobileSmooth, (p) => {
    const y = 18 + (-22 - 18) * smootherstep(p)
    return `translate3d(0px, ${y.toFixed(2)}px, 0)`
  })

  // Shared MotionValues across the stage (cuts subscriber count sharply)
  const centerOpacity = useTransform(
    desktopProgress,
    (p) => 1 - smootherstep((p - 0.1) / (0.78 - 0.1))
  )
  const headingTransform = useTransform(desktopProgress, (p) => {
    const y = PRODUCTS_HEADING_OFFSET_PX * (1 - smootherstep((p - 0.04) / (0.72 - 0.04)))
    return `translate3d(0px, ${y.toFixed(2)}px, 0)`
  })

  const slotsByColumn = useMemo(() => {
    const resolved = assignCollageSlots(items)
    return PRODUCTS_COLUMN_SPECS.map((colSpec) => ({
      colSpec,
      slots: resolved.filter((s) => s.col === colSpec.col),
    }))
  }, [items])

  const mobileItems = useMemo(() => items.slice(0, PRODUCTS_MOBILE_MAX_IMAGES), [items])
  const mobileTopItems = useMemo(() => mobileItems.slice(0, 4), [mobileItems])
  const mobileBottomItems = useMemo(() => mobileItems.slice(4, 8), [mobileItems])

  const trimmedSubtitle = subtitle.trim()
  const safeHref = sanitizeCtaHref(ctaHref)
  const isInternalRoute = safeHref.startsWith('/')

  const stateMode = instantFlank ? 'reduced' : isMobile ? 'mobile' : 'sticky'

  return (
    <section
      ref={trackRef}
      id="products"
      data-nav-theme="light"
      className={
        instantFlank
          ? 'products-section products-section-static'
          : 'products-section products-track'
      }
      data-products-state={stateMode}
      data-active="false"
      aria-labelledby="products-heading"
      style={
        instantFlank
          ? undefined
          : ({
              '--products-track-desktop': `${PRODUCTS_SCROLL_TRACK_DESKTOP_VH}vh`,
            } as CSSProperties)
      }
    >
      <div className={instantFlank ? 'products-static-stage' : 'products-sticky-stage'}>
        {/* Desktop 8-column wall -> flank collage */}
        <div className="products-desktop-grid">
          {slotsByColumn.map(({ colSpec, slots }) => (
            <DesktopCollageColumn
              key={colSpec.col}
              colSpec={colSpec}
              slots={slots}
              smoothProgress={desktopProgress}
              centerOpacity={centerOpacity}
              instantFlank={instantFlank}
            />
          ))}
        </div>

        {/* Mobile (<768px) top two-column parallax cluster (no long pin) */}
        <div ref={mobileGridRef} className="products-mobile-grid products-mobile-grid-top">
          <motion.div
            className="products-mobile-col"
            style={instantFlank ? undefined : { transform: mobileLeftTransform }}
          >
            {[0, 2].map((idx) =>
              mobileTopItems[idx] ? (
                <div
                  key={mobileTopItems[idx]!.id}
                  className="products-card-wrap products-photo-card"
                >
                  <CollagePhotoCardContent item={mobileTopItems[idx]!} />
                </div>
              ) : (
                <div key={`m-top-l-${idx}`} className="products-card-wrap">
                  <div className="products-placeholder-card" aria-hidden="true" />
                </div>
              )
            )}
          </motion.div>
          <motion.div
            className="products-mobile-col products-mobile-col-stagger"
            style={instantFlank ? undefined : { transform: mobileRightTransform }}
          >
            {[1, 3].map((idx) =>
              mobileTopItems[idx] ? (
                <div
                  key={mobileTopItems[idx]!.id}
                  className="products-card-wrap products-photo-card"
                >
                  <CollagePhotoCardContent item={mobileTopItems[idx]!} />
                </div>
              ) : (
                <div key={`m-top-r-${idx}`} className="products-card-wrap">
                  <div className="products-placeholder-card" aria-hidden="true" />
                </div>
              )
            )}
          </motion.div>
        </div>

        {/* Centered editorial block */}
        <motion.div
          className="products-center-block"
          style={instantFlank || isMobile ? undefined : { transform: headingTransform }}
        >
          <SectionHeading
            id="products-heading"
            eyebrow="Our Products"
            title={title}
            subtitle={trimmedSubtitle || undefined}
            tone="light"
            align="center"
            titleClassName="products-heading"
          />
          <div className="products-cta-wrap">
            {isInternalRoute ? (
              <Link href={safeHref} className="btn-primary-light">
                <span>{ctaLabel}</span>
                <ArrowRight size={15} strokeWidth={2} aria-hidden="true" />
              </Link>
            ) : (
              <a
                href={safeHref}
                className="btn-primary-light"
                {...(safeHref.startsWith('https://')
                  ? { target: '_blank', rel: 'noopener noreferrer' }
                  : {})}
              >
                <span>{ctaLabel}</span>
                <ArrowRight size={15} strokeWidth={2} aria-hidden="true" />
              </a>
            )}
          </div>
        </motion.div>

        {/* Mobile (<768px) bottom two-column parallax cluster */}
        <div className="products-mobile-grid products-mobile-grid-bottom">
          <motion.div
            className="products-mobile-col"
            style={instantFlank ? undefined : { transform: mobileLeftTransform }}
          >
            {[0, 2].map((idx) =>
              mobileBottomItems[idx] ? (
                <div
                  key={mobileBottomItems[idx]!.id}
                  className="products-card-wrap products-photo-card"
                >
                  <CollagePhotoCardContent item={mobileBottomItems[idx]!} />
                </div>
              ) : (
                <div key={`m-bot-l-${idx}`} className="products-card-wrap">
                  <div className="products-placeholder-card" aria-hidden="true" />
                </div>
              )
            )}
          </motion.div>
          <motion.div
            className="products-mobile-col products-mobile-col-stagger"
            style={instantFlank ? undefined : { transform: mobileRightTransform }}
          >
            {[1, 3].map((idx) =>
              mobileBottomItems[idx] ? (
                <div
                  key={mobileBottomItems[idx]!.id}
                  className="products-card-wrap products-photo-card"
                >
                  <CollagePhotoCardContent item={mobileBottomItems[idx]!} />
                </div>
              ) : (
                <div key={`m-bot-r-${idx}`} className="products-card-wrap">
                  <div className="products-placeholder-card" aria-hidden="true" />
                </div>
              )
            )}
          </motion.div>
        </div>
      </div>
    </section>
  )
}

export default function ProductsCollage(props: ProductsCollageProps) {
  if (props.items.length === 0) {
    return null
  }
  return <ProductsCollageTrack {...props} />
}
