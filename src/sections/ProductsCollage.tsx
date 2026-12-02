'use client'

import { memo, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import Link from 'next/link'
import {
  cubicBezier,
  motion,
  useMotionValue,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
  type MotionValue,
} from 'framer-motion'
import { ArrowRight } from 'lucide-react'
import { buildCloudinaryPortraitSrcSet } from '@/lib/media/transforms'
import {
  PRODUCTS_COLUMN_SPECS,
  PRODUCTS_MOBILE_MAX_IMAGES,
  PRODUCTS_SCROLL_TRACK_DESKTOP_VH,
  PRODUCTS_SPRING,
  assignCollageSlots,
  type CollageColumnSpec,
  type ResolvedCollageSlot,
} from '@/lib/products/collage-motion'
import type { PublicProductCollageItem } from '@/lib/services/public-content'

const CALM_EASE = cubicBezier(0.22, 1, 0.36, 1)

function sanitizeCtaHref(rawHref: string): string {
  const trimmed = rawHref.trim()
  if (/^(#|\/(?!\/)|https:\/\/)/.test(trimmed)) return trimmed
  return '#contact'
}

interface CollagePhotoCardProps {
  item: PublicProductCollageItem
  priorityHint?: boolean
}

const CollagePhotoCardContent = memo(function CollagePhotoCardContent({
  item,
}: CollagePhotoCardProps) {
  const { src, srcSet } = useMemo(() => buildCloudinaryPortraitSrcSet(item.url, 360), [item.url])
  const alt = item.altText.trim() || item.projectTitle

  const media = (
    <>
      {/* eslint-disable-next-line @next/next/no-img-element -- Direct Cloudinary smart-crop (c_fill,g_auto,ar_3:4,f_auto) 1x/2x srcset without _next/image proxy */}
      <img
        src={src}
        srcSet={srcSet}
        sizes="(max-width: 767px) 42vw, 13vw"
        alt={alt}
        width={item.width}
        height={item.height}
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

const DesktopSlotCard = memo(function DesktopSlotCard({
  slot,
  smoothProgress,
  instantFlank,
  shouldWillChange,
}: {
  slot: ResolvedCollageSlot
  smoothProgress: MotionValue<number>
  instantFlank: boolean
  shouldWillChange: boolean
}) {
  const scale = useTransform(smoothProgress, [0, 0.88], [0.9, 1], { ease: CALM_EASE })
  const rotate = useTransform(smoothProgress, [0, 0.72], [slot.initialTiltDeg, 0], {
    ease: CALM_EASE,
  })

  if (!slot.item) {
    return (
      <div className="products-card-wrap">
        <div className="products-placeholder-card" aria-hidden="true" />
      </div>
    )
  }

  return (
    <motion.div
      className="products-card-wrap products-photo-card"
      style={
        instantFlank
          ? { scale: 1, rotate: 0 }
          : {
              scale,
              rotate,
              willChange: shouldWillChange ? 'transform' : undefined,
            }
      }
    >
      <CollagePhotoCardContent item={slot.item} />
    </motion.div>
  )
})

const DesktopCollageColumn = memo(function DesktopCollageColumn({
  colSpec,
  slots,
  smoothProgress,
  instantFlank,
  shouldWillChange,
}: {
  colSpec: CollageColumnSpec
  slots: ResolvedCollageSlot[]
  smoothProgress: MotionValue<number>
  instantFlank: boolean
  shouldWillChange: boolean
}) {
  const y = useTransform(
    smoothProgress,
    colSpec.isCenter ? [0.08, 0.73] : [0, 0.92],
    [colSpec.yStartPx, colSpec.yEndPx],
    { ease: CALM_EASE }
  )
  const centerOpacity = useTransform(smoothProgress, [0.16, 0.62], [1, 0], { ease: CALM_EASE })

  const columnStyle: CSSProperties = instantFlank
    ? {
        paddingTop: colSpec.topOffsetPx,
        transform: `translateY(${colSpec.yEndPx}px)`,
        opacity: colSpec.isCenter ? 0 : 1,
        pointerEvents: colSpec.isCenter ? 'none' : undefined,
      }
    : {
        paddingTop: colSpec.topOffsetPx,
      }

  return (
    <motion.div
      className={colSpec.isCenter ? 'products-col products-col-center' : 'products-col'}
      data-col-role={colSpec.role}
      aria-hidden={colSpec.isCenter && instantFlank ? true : undefined}
      style={
        instantFlank
          ? columnStyle
          : {
              paddingTop: colSpec.topOffsetPx,
              y,
              opacity: colSpec.isCenter ? centerOpacity : 1,
              willChange: shouldWillChange ? 'transform, opacity' : undefined,
            }
      }
    >
      {slots.map((slot) => (
        <DesktopSlotCard
          key={slot.id}
          slot={slot}
          smoothProgress={smoothProgress}
          instantFlank={instantFlank}
          shouldWillChange={shouldWillChange}
        />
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
  const prefersReduced = useReducedMotion()
  const [isNearViewport, setIsNearViewport] = useState(false)
  const [isMobile, setIsMobile] = useState(false)

  useEffect(() => {
    if (typeof window === 'undefined') return undefined
    const mq = window.matchMedia('(max-width: 767px)')
    const sync = () => setIsMobile(mq.matches)
    sync()
    mq.addEventListener('change', sync)
    return () => mq.removeEventListener('change', sync)
  }, [])

  useEffect(() => {
    const el = trackRef.current
    if (!el || typeof IntersectionObserver === 'undefined') return undefined
    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0]
        if (entry) setIsNearViewport(entry.isIntersecting)
      },
      { rootMargin: '250px 0px' }
    )
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  const instantFlank = Boolean(prefersReduced)

  const { scrollYProgress: desktopRawProgress } = useScroll({
    target: trackRef,
    offset: ['start start', 'end end'],
  })
  const desktopSmooth = useSpring(desktopRawProgress, PRODUCTS_SPRING)
  const staticFlank = useMotionValue(1)
  const desktopProgress = instantFlank ? staticFlank : desktopSmooth

  const { scrollYProgress: mobileRawProgress } = useScroll({
    target: mobileGridRef,
    offset: ['start end', 'end start'],
  })
  const mobileSmooth = useSpring(mobileRawProgress, PRODUCTS_SPRING)
  const mobileLeftY = useTransform(mobileSmooth, [0, 1], [6, -14], { ease: CALM_EASE })
  const mobileRightY = useTransform(mobileSmooth, [0, 1], [18, -22], { ease: CALM_EASE })

  const headingY = useTransform(desktopProgress, [0.1, 0.6], [38, 0], { ease: CALM_EASE })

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
      className={
        instantFlank
          ? 'products-section products-section-static'
          : 'products-section products-track'
      }
      data-products-state={stateMode}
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
              instantFlank={instantFlank}
              shouldWillChange={isNearViewport && !isMobile && !instantFlank}
            />
          ))}
        </div>

        {/* Mobile (<768px) top two-column parallax cluster (no long pin) */}
        <div ref={mobileGridRef} className="products-mobile-grid products-mobile-grid-top">
          <motion.div
            className="products-mobile-col"
            style={
              instantFlank
                ? undefined
                : {
                    y: mobileLeftY,
                    willChange: isNearViewport && isMobile ? 'transform' : undefined,
                  }
            }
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
            style={
              instantFlank
                ? undefined
                : {
                    y: mobileRightY,
                    willChange: isNearViewport && isMobile ? 'transform' : undefined,
                  }
            }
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
          style={
            instantFlank || isMobile
              ? undefined
              : { y: headingY, willChange: isNearViewport ? 'transform' : undefined }
          }
        >
          <h2 id="products-heading" className="products-heading">
            {title}
          </h2>
          {trimmedSubtitle && <p className="products-subtitle">{trimmedSubtitle}</p>}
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
            style={
              instantFlank
                ? undefined
                : {
                    y: mobileLeftY,
                    willChange: isNearViewport && isMobile ? 'transform' : undefined,
                  }
            }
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
            style={
              instantFlank
                ? undefined
                : {
                    y: mobileRightY,
                    willChange: isNearViewport && isMobile ? 'transform' : undefined,
                  }
            }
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
