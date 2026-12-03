'use client'

import { memo, useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import Link from 'next/link'
import { motion, useMotionValue, useReducedMotion, useSpring, useTransform } from 'framer-motion'
import FadeIn from '@/components/public/FadeIn'
import ProjectsClosingBlock, {
  type ClosingGeometryMetrics,
} from '@/components/public/ProjectsClosingBlock'
import { buildCloudinaryPortraitSrcSet } from '@/lib/media/transforms'
import { CLOSING_SPRING } from '@/lib/projects/closing-motion'
import {
  PROJECTS_CARD_DIMENSIONS,
  PROJECTS_EAGER_PREDECODE_LIMIT,
  PROJECTS_SPRING,
  PROJECTS_ZIGZAG_OFFSET_DESKTOP_PX,
  PROJECTS_ZIGZAG_OFFSET_MOBILE_PX,
  clamp01,
  computeCardFocusScrollY,
  computeClosingMarginTopPx,
  computeTrackScrollSpec,
  computeTrackTranslateX,
  getCardPolygon,
  getCardSurface,
  shouldPinProjectsGallery,
} from '@/lib/projects/gallery-motion'
import type { PublicProject } from '@/lib/services/public-content'

interface GalleryMetrics {
  pinStartY: number
  scrollDistancePx: number
  maxTranslateX: number
  holdFraction: number
  viewportWidth: number
  viewportHeight: number
  closingStartY: number
  closingSpanPx: number
  cardPositions: Array<{ left: number; width: number }>
}

interface ProjectGalleryCardProps {
  project: PublicProject
  index: number
  isMobile: boolean
  onCardFocus: (index: number) => void
}

const ProjectGalleryCard = memo(function ProjectGalleryCard({
  project,
  index,
  isMobile,
  onCardFocus,
}: ProjectGalleryCardProps) {
  const surface = getCardSurface(index)
  const polygon = getCardPolygon(index)
  const cover = project.media.find((m) => m.asset.resourceType === 'image') ?? null
  const zigzagMagnitude = isMobile
    ? PROJECTS_ZIGZAG_OFFSET_MOBILE_PX
    : PROJECTS_ZIGZAG_OFFSET_DESKTOP_PX
  const zigzagOffset = index % 2 === 0 ? -zigzagMagnitude : zigzagMagnitude

  const srcSetInfo = useMemo(() => {
    if (!cover) return null
    return buildCloudinaryPortraitSrcSet(cover.asset.url, PROJECTS_CARD_DIMENSIONS.imageSmallWidth)
  }, [cover])

  const cardStyle = {
    '--projects-card-bg': surface.backgroundCss,
    '--projects-card-fg': surface.textHex,
    '--projects-card-cat': surface.categoryTextHex,
    '--projects-card-badge-border': surface.badgeBorderCss,
    '--projects-card-zigzag': `${zigzagOffset}px`,
  } as CSSProperties

  return (
    <li className="projects-card-item" style={cardStyle}>
      <Link
        href={`/projects/${project.slug}`}
        className="projects-card-link"
        aria-label={project.title}
        onFocus={() => onCardFocus(index)}
        data-surface={surface.id}
      >
        {/* Right-side polygon photo cutout or decorative diagonal shape */}
        {cover && srcSetInfo ? (
          <div
            className="projects-card-photo-clip"
            style={{ clipPath: polygon }}
            aria-hidden="true"
          >
            {/* eslint-disable-next-line @next/next/no-img-element -- Direct Cloudinary smart-crop (c_fill,g_auto,ar_3:4,f_auto) 1x/2x srcset */}
            <img
              src={srcSetInfo.src}
              srcSet={srcSetInfo.isCloudinary ? srcSetInfo.srcSet : undefined}
              sizes="(max-width: 767px) 56vw, 27vw"
              alt=""
              width={PROJECTS_CARD_DIMENSIONS.imageSmallWidth}
              height={PROJECTS_CARD_DIMENSIONS.imageSmallHeight}
              loading="lazy"
              decoding="async"
              className="projects-card-img"
            />
          </div>
        ) : (
          <div
            className="projects-card-decorative-shape"
            style={{ clipPath: polygon, background: surface.decorativeFillCss }}
            aria-hidden="true"
          />
        )}

        {/* Left-aligned content: top-left numbered circle + bottom-left category & title */}
        <div className="projects-card-content" aria-hidden="true">
          <span className="projects-card-badge">{project.numberLabel}</span>
          <div className="projects-card-text">
            {project.category && <div className="projects-card-category">{project.category}</div>}
            <h3 className="projects-card-title">{project.title}</h3>
          </div>
        </div>
      </Link>
    </li>
  )
})

interface ProjectsProps {
  items: PublicProject[]
}

function ProjectsGallery({ items }: ProjectsProps) {
  const sectionRef = useRef<HTMLElement>(null)
  const trackContainerRef = useRef<HTMLDivElement>(null)
  const stageRef = useRef<HTMLDivElement>(null)
  const trackListRef = useRef<HTMLUListElement>(null)
  const closingRef = useRef<HTMLDivElement>(null)
  const lineStageRefs = useRef<Array<HTMLDivElement | null>>([])
  const predecodedRef = useRef(false)

  const prefersReduced = Boolean(useReducedMotion())
  const [isMobile, setIsMobile] = useState(false)

  const metricsRef = useRef<GalleryMetrics>({
    pinStartY: 0,
    scrollDistancePx: 1,
    maxTranslateX: 0,
    holdFraction: 0,
    viewportWidth: 1440,
    viewportHeight: 900,
    closingStartY: 0,
    closingSpanPx: 1,
    cardPositions: [],
  })

  const closingMetricsRef = useRef<ClosingGeometryMetrics>({
    closingAbsLeft: 0,
    closingAbsTop: 0,
    viewportWidth: 1440,
    viewportHeight: 900,
    isMobile: false,
    lineOffsets: [],
  })

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return undefined
    const mq = window.matchMedia('(max-width: 767px)')
    const sync = () => setIsMobile(mq.matches)
    sync()
    mq.addEventListener('change', sync)
    return () => mq.removeEventListener('change', sync)
  }, [])

  const isPinned = shouldPinProjectsGallery(items.length, prefersReduced)
  const mode = prefersReduced ? 'reduced' : isPinned ? 'pinned' : 'static'

  const rawProgress = useMotionValue(0)
  const smoothProgress = useSpring(rawProgress, PROJECTS_SPRING)
  const closingRawProgress = useMotionValue(0)
  const closingSmoothProgress = useSpring(closingRawProgress, CLOSING_SPRING)

  const trackTransform = useTransform(smoothProgress, (p) => {
    const { maxTranslateX, holdFraction } = metricsRef.current
    const x = computeTrackTranslateX(p, maxTranslateX, holdFraction)
    return `translate3d(${x.toFixed(2)}px, 0px, 0)`
  })

  // Precompute all layout metrics on mount & ResizeObserver; scroll loop reads cached numbers only
  useEffect(() => {
    if (typeof window === 'undefined' || prefersReduced) return undefined

    const updateProgressFromScroll = () => {
      const sy = window.scrollY
      const m = metricsRef.current
      if (isPinned) {
        rawProgress.set(clamp01((sy - m.pinStartY) / m.scrollDistancePx))
      }
      closingRawProgress.set(clamp01((sy - m.closingStartY) / m.closingSpanPx))
    }

    const measureGeometry = () => {
      const sy = window.scrollY
      const vh = window.innerHeight || 900
      metricsRef.current.viewportHeight = vh

      const containerEl = trackContainerRef.current
      const stageEl = stageRef.current
      const listEl = trackListRef.current

      if (isPinned && containerEl && stageEl && listEl) {
        const viewportWidth = stageEl.clientWidth || window.innerWidth || 1440
        const trackWidth = listEl.scrollWidth
        const spec = computeTrackScrollSpec({
          trackWidth,
          viewportWidth,
          viewportHeight: vh,
        })
        const nextHeight = `${spec.containerHeightPx}px`
        if (containerEl.style.height !== nextHeight) {
          containerEl.style.height = nextHeight
        }

        const containerRect = containerEl.getBoundingClientRect()
        const cardElements = Array.from(listEl.children) as HTMLElement[]
        const cardPositions = cardElements.map((el) => ({
          left: el.offsetLeft,
          width: el.offsetWidth,
        }))

        metricsRef.current.pinStartY = containerRect.top + sy
        metricsRef.current.scrollDistancePx = spec.scrollDistancePx
        metricsRef.current.maxTranslateX = spec.maxTranslateX
        metricsRef.current.holdFraction = spec.holdFraction
        metricsRef.current.viewportWidth = viewportWidth
        metricsRef.current.cardPositions = cardPositions
      }

      const closingEl = closingRef.current
      if (closingEl) {
        if (isPinned && listEl) {
          const firstCardEl = listEl.children[0] as HTMLElement | undefined
          const cardHeight = firstCardEl?.offsetHeight ?? 0
          const zigzagOffsetPx =
            (stageEl?.clientWidth ?? window.innerWidth) < 768
              ? PROJECTS_ZIGZAG_OFFSET_MOBILE_PX
              : PROJECTS_ZIGZAG_OFFSET_DESKTOP_PX
          const marginTopPx = computeClosingMarginTopPx({
            viewportHeight: vh,
            cardHeight,
            zigzagOffsetPx,
          })
          const nextMarginTop = `${marginTopPx}px`
          if (closingEl.style.marginTop !== nextMarginTop) {
            closingEl.style.marginTop = nextMarginTop
          }
        } else if (closingEl.style.marginTop !== '') {
          closingEl.style.marginTop = ''
        }

        const closingRect = closingEl.getBoundingClientRect()
        const absTop = closingRect.top + sy
        const absLeft = closingRect.left + window.scrollX
        metricsRef.current.closingStartY = absTop - vh
        metricsRef.current.closingSpanPx = Math.max(1, closingRect.height + vh)

        const vw = window.innerWidth || 1440
        const lineOffsets = lineStageRefs.current.map((stageEl) => {
          if (!stageEl) return { left: 0, top: 0 }
          const motionEl = stageEl.parentElement
          const left = (closingEl.clientWidth - stageEl.offsetWidth) / 2
          const top = motionEl ? motionEl.offsetTop : 0
          return { left, top }
        })
        closingMetricsRef.current = {
          closingAbsLeft: absLeft,
          closingAbsTop: absTop,
          viewportWidth: vw,
          viewportHeight: vh,
          isMobile: vw < 768,
          lineOffsets,
        }
      }

      updateProgressFromScroll()
    }

    measureGeometry()

    const resizeObserver =
      typeof ResizeObserver !== 'undefined' ? new ResizeObserver(measureGeometry) : null
    if (trackListRef.current) resizeObserver?.observe(trackListRef.current)
    if (stageRef.current) resizeObserver?.observe(stageRef.current)
    if (closingRef.current) resizeObserver?.observe(closingRef.current)
    if (sectionRef.current) resizeObserver?.observe(sectionRef.current)

    let cancelled = false
    if (typeof document !== 'undefined' && document.fonts?.ready) {
      void document.fonts.ready.then(() => {
        if (!cancelled) measureGeometry()
      })
    }

    window.addEventListener('resize', measureGeometry, { passive: true })
    window.addEventListener('scroll', updateProgressFromScroll, { passive: true })

    return () => {
      cancelled = true
      resizeObserver?.disconnect()
      window.removeEventListener('resize', measureGeometry)
      window.removeEventListener('scroll', updateProgressFromScroll)
    }
  }, [isPinned, prefersReduced, rawProgress, closingRawProgress, items.length])

  // Gate will-change and pre-decode up to 8 card cover images when approaching viewport
  useEffect(() => {
    const sectionEl = sectionRef.current
    if (!sectionEl || typeof IntersectionObserver === 'undefined') return undefined

    const activeObserver = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.target === sectionEl) {
            sectionEl.setAttribute('data-active', entry.isIntersecting ? 'true' : 'false')
          } else if (entry.target === trackContainerRef.current) {
            trackContainerRef.current.setAttribute(
              'data-track-active',
              entry.isIntersecting ? 'true' : 'false'
            )
          } else if (entry.target === closingRef.current) {
            closingRef.current.setAttribute(
              'data-closing-active',
              entry.isIntersecting ? 'true' : 'false'
            )
          }
        }
      },
      { rootMargin: '240px 0px' }
    )
    activeObserver.observe(sectionEl)
    if (trackContainerRef.current) {
      activeObserver.observe(trackContainerRef.current)
    }
    if (closingRef.current) {
      activeObserver.observe(closingRef.current)
    }

    const predecodeObserver = new IntersectionObserver(
      (entries) => {
        if (!entries.some((e) => e.isIntersecting) || predecodedRef.current) return
        predecodedRef.current = true
        predecodeObserver.disconnect()

        const imgs = Array.from(
          sectionEl.querySelectorAll<HTMLImageElement>('img.projects-card-img')
        ).slice(0, PROJECTS_EAGER_PREDECODE_LIMIT)

        imgs.forEach((img) => {
          if (img.loading === 'lazy') img.loading = 'eager'
          if (typeof img.decode === 'function') {
            void img.decode().catch(() => {})
          }
        })
      },
      { rootMargin: '1200px 0px' }
    )
    predecodeObserver.observe(sectionEl)

    return () => {
      activeObserver.disconnect()
      predecodeObserver.disconnect()
    }
  }, [items.length])

  // Keyboard accessibility: scroll pinned track to bring focused off-screen card into view
  const handleCardFocus = useCallback(
    (index: number) => {
      if (typeof window === 'undefined') return
      if (stageRef.current && stageRef.current.scrollLeft !== 0) {
        stageRef.current.scrollLeft = 0
      }
      if (!isPinned) {
        const listEl = trackListRef.current
        const cardEl = listEl?.children[index] as HTMLElement | undefined
        cardEl?.scrollIntoView({ inline: 'center', block: 'nearest' })
        return
      }

      const m = metricsRef.current
      const pos = m.cardPositions[index]
      if (!pos) return

      const targetScrollY = computeCardFocusScrollY({
        cardLeft: pos.left,
        cardWidth: pos.width,
        viewportWidth: m.viewportWidth,
        maxTranslateX: m.maxTranslateX,
        pinStartY: m.pinStartY,
        scrollDistancePx: m.scrollDistancePx,
        holdFraction: m.holdFraction,
      })

      rawProgress.set(clamp01((targetScrollY - m.pinStartY) / m.scrollDistancePx))
      if (Math.abs(window.scrollY - targetScrollY) > 4) {
        window.scrollTo({ top: targetScrollY, behavior: 'instant' })
      }
    },
    [isPinned, rawProgress]
  )

  return (
    <section
      ref={sectionRef}
      id="projects"
      className="projects-section"
      data-projects-mode={mode}
      data-active="false"
      aria-labelledby="projects-heading"
      style={
        {
          '--projects-card-width': PROJECTS_CARD_DIMENSIONS.desktopWidthClamp,
          '--projects-card-width-mobile': PROJECTS_CARD_DIMENSIONS.mobileWidthClamp,
          '--projects-card-max-height-vh': String(PROJECTS_CARD_DIMENSIONS.maxHeightVh),
          '--projects-card-aspect': PROJECTS_CARD_DIMENSIONS.aspectRatio,
        } as CSSProperties
      }
    >
      {/* Preserved section heading block */}
      <div className="projects-header-wrap">
        <FadeIn>
          <div className="projects-header-row">
            <div>
              <span className="label" style={{ display: 'inline-block', marginBottom: 16 }}>
                Our Work
              </span>
              <h2
                id="projects-heading"
                className="display hero-gradient"
                style={{
                  fontSize: 'clamp(3.5rem,10vw,120px)',
                  textTransform: 'uppercase',
                }}
              >
                Projects
              </h2>
            </div>
            <Link
              href="/projects"
              className="btn-secondary"
              style={{ fontSize: 13, padding: '10px 22px' }}
            >
              All Case Studies →
            </Link>
          </div>
        </FadeIn>
      </div>

      {/* Horizontal card gallery */}
      {mode === 'pinned' ? (
        <div
          ref={trackContainerRef}
          className="projects-track-container"
          data-track-active="false"
          style={
            {
              '--projects-fallback-cards': items.length,
            } as CSSProperties
          }
        >
          <div ref={stageRef} className="projects-sticky-stage">
            <motion.ul
              ref={trackListRef}
              className="projects-card-track"
              style={{ transform: trackTransform }}
            >
              {items.map((project, index) => (
                <ProjectGalleryCard
                  key={project.id}
                  project={project}
                  index={index}
                  isMobile={isMobile}
                  onCardFocus={handleCardFocus}
                />
              ))}
            </motion.ul>
          </div>
        </div>
      ) : mode === 'reduced' ? (
        <div className="projects-reduced-strip">
          <ul ref={trackListRef} className="projects-card-track projects-card-track-reduced">
            {items.map((project, index) => (
              <ProjectGalleryCard
                key={project.id}
                project={project}
                index={index}
                isMobile={isMobile}
                onCardFocus={handleCardFocus}
              />
            ))}
          </ul>
        </div>
      ) : (
        <div className="projects-static-wrap">
          <ul ref={trackListRef} className="projects-card-track projects-card-track-static">
            {items.map((project, index) => (
              <ProjectGalleryCard
                key={project.id}
                project={project}
                index={index}
                isMobile={isMobile}
                onCardFocus={handleCardFocus}
              />
            ))}
          </ul>
        </div>
      )}

      {/* Closing block immediately following the stage with zero dead gap */}
      <ProjectsClosingBlock
        closingRef={closingRef}
        smoothProgress={closingSmoothProgress}
        prefersReduced={prefersReduced}
        closingMetricsRef={closingMetricsRef}
        lineStageRefs={lineStageRefs}
      />
    </section>
  )
}

export default function Projects({ items }: ProjectsProps) {
  if (items.length === 0) {
    return null
  }
  return <ProjectsGallery items={items} />
}
