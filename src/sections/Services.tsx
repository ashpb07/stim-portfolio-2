'use client'

import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react'
import Image from 'next/image'
import FadeIn from '@/components/public/FadeIn'
import { optimizeCloudinaryUrl } from '@/lib/media/urls'
import type { PublicService } from '@/lib/services/public-content'

interface ServicesProps {
  items: PublicService[]
}

const SLIDE_INTERVAL_MS = 1200

export default function Services({ items }: ServicesProps) {
  const [hoveredId, setHoveredId] = useState<string | null>(null)
  const [focusedId, setFocusedId] = useState<string | null>(null)
  const [tappedId, setTappedId] = useState<string | null>(null)
  const [activatedIds, setActivatedIds] = useState<Set<string>>(() => new Set())
  const [isAccordionMode, setIsAccordionMode] = useState(false)
  const [prefersReduced, setPrefersReduced] = useState(false)
  const [activeSlideIndex, setActiveSlideIndex] = useState(0)

  const pointerDownRef = useRef(false)
  const listRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return

    const hoverNoneMql = window.matchMedia('(hover: none)')
    const narrowMql = window.matchMedia('(max-width: 767px)')
    const motionMql = window.matchMedia('(prefers-reduced-motion: reduce)')

    const syncModes = () => {
      setIsAccordionMode(hoverNoneMql.matches || narrowMql.matches)
      setPrefersReduced(motionMql.matches)
    }

    syncModes()
    hoverNoneMql.addEventListener('change', syncModes)
    narrowMql.addEventListener('change', syncModes)
    motionMql.addEventListener('change', syncModes)
    return () => {
      hoverNoneMql.removeEventListener('change', syncModes)
      narrowMql.removeEventListener('change', syncModes)
      motionMql.removeEventListener('change', syncModes)
    }
  }, [])

  const activeId = isAccordionMode ? tappedId : hoveredId || focusedId
  const activeService = items.find((item) => item.id === activeId) ?? null
  const activeSlideCount = activeService?.previewMedia.length ?? 0

  useEffect(() => {
    if (!activeId || prefersReduced || activeSlideCount <= 1) {
      return
    }
    const timer = window.setInterval(() => {
      setActiveSlideIndex((prev) => (prev + 1) % activeSlideCount)
    }, SLIDE_INTERVAL_MS)
    return () => window.clearInterval(timer)
  }, [activeId, activeSlideCount, prefersReduced])

  const preloadRowMedia = useCallback((service: PublicService) => {
    if (typeof window === 'undefined' || service.previewMedia.length === 0) return
    for (const item of service.previewMedia) {
      const optimizedSrc = optimizeCloudinaryUrl(item.asset.url, {
        width: 240,
        height: 164,
        crop: 'fill',
        format: 'auto',
        quality: 'auto',
      })
      const img = new window.Image()
      img.src = optimizedSrc
    }
  }, [])

  const activateRow = useCallback(
    (service: PublicService) => {
      setActivatedIds((prev) => {
        if (prev.has(service.id)) return prev
        const next = new Set(prev)
        next.add(service.id)
        return next
      })
      if (!activatedIds.has(service.id)) {
        preloadRowMedia(service)
      }
    },
    [activatedIds, preloadRowMedia]
  )

  if (items.length === 0) {
    return null
  }

  return (
    <section
      id="services"
      style={{
        background: 'var(--off-white)',
        borderRadius: 'var(--r-section) var(--r-section) 0 0',
        padding: 'clamp(60px,8vw,120px) clamp(20px,5vw,52px)',
      }}
    >
      <div style={{ maxWidth: 1000, margin: '0 auto' }}>
        <FadeIn>
          <span className="label label-light" style={{ display: 'inline-block', marginBottom: 16 }}>
            What We Do
          </span>
          <h2
            className="display"
            style={{
              color: 'var(--black)',
              fontSize: 'clamp(3.5rem,10vw,120px)',
              textTransform: 'uppercase',
              marginBottom: 'clamp(40px,6vw,88px)',
            }}
          >
            Services
          </h2>
        </FadeIn>

        <div
          ref={listRef}
          className="services-list"
          data-accordion-mode={isAccordionMode ? 'true' : 'false'}
          onMouseLeave={() => {
            if (!isAccordionMode) setHoveredId(null)
          }}
        >
          {items.map((service, i) => {
            const { id, slug, numberLabel, name, description, tags, previewMedia } = service
            const safeTags = Array.isArray(tags) ? tags : []
            const safeMedia = Array.isArray(previewMedia) ? previewMedia : []
            const isExpanded = activeId === id
            const isActivated = isExpanded || activatedIds.has(id)
            const hasMedia = safeMedia.length > 0
            const hasTags = safeTags.length > 0
            const currentSlide =
              isExpanded && hasMedia && !prefersReduced ? activeSlideIndex % safeMedia.length : 0
            const activeMedia = hasMedia ? safeMedia[currentSlide] : undefined
            const hasActiveAlt = Boolean(activeMedia?.asset.altText.trim())
            const detailsId = `service-details-${slug}`

            return (
              <FadeIn key={id} delay={i * 0.07}>
                <div
                  className="service-row"
                  data-service-slug={slug}
                  data-expanded={isExpanded ? 'true' : 'false'}
                  onPointerDown={() => {
                    pointerDownRef.current = true
                    if (
                      typeof window !== 'undefined' &&
                      typeof window.requestAnimationFrame === 'function'
                    ) {
                      window.requestAnimationFrame(() => {
                        pointerDownRef.current = false
                      })
                    }
                  }}
                  onMouseEnter={() => {
                    if (isAccordionMode) return
                    activateRow(service)
                    setActiveSlideIndex(0)
                    setHoveredId(id)
                  }}
                  onMouseLeave={() => {
                    if (isAccordionMode) return
                    setHoveredId((prev) => (prev === id ? null : prev))
                  }}
                >
                  <div className="service-band-bg" aria-hidden="true">
                    <div className="service-band-orb" />
                  </div>

                  <div className="service-col-left">
                    <span className="service-number">{numberLabel}</span>

                    {hasMedia && (
                      <div
                        className="service-thumb-collapse"
                        aria-hidden={hasActiveAlt ? undefined : true}
                      >
                        <div className="service-thumb-inner">
                          <div className="service-thumb-frame">
                            {isActivated &&
                              safeMedia.map((mediaItem, idx) => {
                                const src = optimizeCloudinaryUrl(mediaItem.asset.url, {
                                  width: 240,
                                  height: 164,
                                  crop: 'fill',
                                  format: 'auto',
                                  quality: 'auto',
                                })
                                const isActiveSlide = idx === currentSlide
                                const alt = mediaItem.asset.altText.trim()
                                return (
                                  <Image
                                    key={mediaItem.id}
                                    src={src}
                                    alt={isActiveSlide ? alt : ''}
                                    aria-hidden={isActiveSlide && alt.length > 0 ? undefined : true}
                                    width={110}
                                    height={75}
                                    unoptimized
                                    loading="lazy"
                                    className={`service-thumb-img${isActiveSlide ? ' is-active' : ''}`}
                                  />
                                )
                              })}
                          </div>
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="service-col-main">
                    <button
                      type="button"
                      className="service-row-trigger"
                      aria-expanded={isExpanded}
                      aria-controls={detailsId}
                      onClick={() => {
                        pointerDownRef.current = false
                        activateRow(service)
                        if (isAccordionMode) {
                          setActiveSlideIndex(0)
                          setTappedId((prev) => (prev === id ? null : id))
                        }
                      }}
                      onFocus={() => {
                        const wasPointer = pointerDownRef.current
                        pointerDownRef.current = false
                        if (wasPointer && isAccordionMode) return
                        activateRow(service)
                        setActiveSlideIndex(0)
                        if (!wasPointer) {
                          setFocusedId(id)
                        }
                      }}
                      onBlur={(e) => {
                        const next = e.relatedTarget
                        if (!next || !(next instanceof Node) || !e.currentTarget.contains(next)) {
                          setFocusedId((prev) => (prev === id ? null : prev))
                        }
                      }}
                    >
                      <span className="service-title-wrap">
                        <span className="service-title-text">{name}</span>
                        <span className="service-title-badge" aria-hidden="true">
                          <svg
                            width="13"
                            height="13"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2.2"
                          >
                            <path d="M7 17L17 7M17 7H7M17 7V17" />
                          </svg>
                        </span>
                      </span>
                    </button>

                    <div id={detailsId} className="service-description">
                      {description}
                    </div>
                  </div>

                  <div className="service-col-right">
                    <div className="service-outer-arrow" aria-hidden="true">
                      <svg
                        width="20"
                        height="20"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.5"
                      >
                        <path d="M7 17L17 7M17 7H7M17 7V17" />
                      </svg>
                    </div>

                    {hasTags && (
                      <div className="service-tags-collapse">
                        <div className="service-tags-inner">
                          <ul className="service-tags" aria-label={`${name} capabilities`}>
                            {safeTags.map((tag, tagIdx) => (
                              <li
                                key={`${tag}-${tagIdx}`}
                                className="service-tag-pill"
                                style={{ '--tag-index': tagIdx } as CSSProperties}
                              >
                                {tag}
                              </li>
                            ))}
                          </ul>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </FadeIn>
            )
          })}
        </div>
      </div>
    </section>
  )
}
