'use client'

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { createPortal } from 'react-dom'
import Link from 'next/link'
import CornerBrackets from './CornerBrackets'
import { useLenisControl } from './MotionProvider'
import type { NavLinkEntry, OverlaySocialLink } from '@/lib/navigation/site-nav'

interface NavbarMenuProps {
  headerId: string
  links: NavLinkEntry[]
  socialLinks: OverlaySocialLink[]
  contactEmail?: string
  basePath: '' | '/'
}

function HamburgerIcon({ open }: { open: boolean }) {
  return (
    <svg
      className={open ? 'nav-menu-icon nav-menu-icon--open' : 'nav-menu-icon'}
      width="22"
      height="16"
      viewBox="0 0 22 16"
      fill="none"
      aria-hidden="true"
    >
      <line className="nav-ham-line nav-ham-line--top" x1="0" y1="2" x2="22" y2="2" />
      <line className="nav-ham-line nav-ham-line--mid" x1="8" y1="8" x2="22" y2="8" />
      <line className="nav-ham-line nav-ham-line--bot" x1="0" y1="14" x2="22" y2="14" />
    </svg>
  )
}

function getFocusableElements(container: HTMLElement | null): HTMLElement[] {
  if (!container) return []
  return Array.from(
    container.querySelectorAll<HTMLElement>(
      'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])'
    )
  ).filter((el) => !el.hasAttribute('disabled') && el.offsetParent !== null)
}

const emptySubscribe = () => () => {}

export default function NavbarMenu({
  headerId,
  links,
  socialLinks,
  contactEmail,
  basePath,
}: NavbarMenuProps) {
  const [menuOpen, setMenuOpen] = useState(false)
  const mounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  )
  const menuButtonRef = useRef<HTMLButtonElement>(null)
  const dialogRef = useRef<HTMLDivElement>(null)
  const firstLinkRef = useRef<HTMLAnchorElement>(null)
  const shouldRestoreFocusRef = useRef(false)
  const { stopScroll, startScroll, scrollTo } = useLenisControl()

  const closeMenu = useCallback(
    (restoreFocus: boolean) => {
      shouldRestoreFocusRef.current = restoreFocus
      setMenuOpen(false)
      startScroll()
    },
    [startScroll]
  )

  const toggleMenu = useCallback(() => {
    setMenuOpen((prev) => {
      const next = !prev
      if (!next) {
        shouldRestoreFocusRef.current = true
        startScroll()
      } else {
        stopScroll()
      }
      return next
    })
  }, [startScroll, stopScroll])

  // Manage scroll lock, background inertness, focus move/trap, Escape key, and focus restoration
  useEffect(() => {
    if (!menuOpen) {
      if (shouldRestoreFocusRef.current) {
        shouldRestoreFocusRef.current = false
        window.requestAnimationFrame(() => {
          menuButtonRef.current?.focus()
        })
      }
      return undefined
    }

    stopScroll()
    const html = document.documentElement
    const prevOverflow = html.style.overflow
    html.style.overflow = 'hidden'

    const inertTargets: HTMLElement[] = []
    const header = document.getElementById(headerId)
    const main = document.getElementById('main-content')
    const footer = document.querySelector('footer')
    for (const candidate of [header, main, footer]) {
      if (candidate instanceof HTMLElement && !candidate.inert) {
        candidate.inert = true
        inertTargets.push(candidate)
      }
    }

    const focusRaf = window.requestAnimationFrame(() => {
      firstLinkRef.current?.focus()
    })

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        closeMenu(true)
        return
      }
      if (event.key !== 'Tab') return

      const focusables = getFocusableElements(dialogRef.current)
      if (focusables.length === 0) return
      const first = focusables[0]!
      const last = focusables[focusables.length - 1]!
      const active = document.activeElement

      if (event.shiftKey) {
        if (active === first || !dialogRef.current?.contains(active)) {
          event.preventDefault()
          last.focus()
        }
      } else if (active === last || !dialogRef.current?.contains(active)) {
        event.preventDefault()
        first.focus()
      }
    }

    window.addEventListener('keydown', onKeyDown)

    return () => {
      window.cancelAnimationFrame(focusRaf)
      window.removeEventListener('keydown', onKeyDown)
      html.style.overflow = prevOverflow
      for (const el of inertTargets) {
        el.inert = false
      }
      startScroll()
    }
  }, [menuOpen, headerId, closeMenu, stopScroll, startScroll])

  const handleLinkClick = useCallback(
    (event: React.MouseEvent<HTMLAnchorElement>, href: string) => {
      closeMenu(false)
      if (href.startsWith('#') && basePath === '') {
        event.preventDefault()
        window.requestAnimationFrame(() => {
          scrollTo(href)
          window.history.replaceState(null, '', href)
        })
      }
    },
    [closeMenu, basePath, scrollTo]
  )

  const trimmedEmail = contactEmail?.trim()
  const hasContactDetails = Boolean(trimmedEmail) || socialLinks.length > 0

  const overlayContent = (
    <div
      id="site-nav-dialog"
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-label="Site navigation"
      aria-hidden={!menuOpen}
      inert={!menuOpen}
      data-open={menuOpen ? 'true' : 'false'}
      className="nav-overlay"
    >
      <div className="nav-overlay-header-bar">
        <CornerBrackets>
          <button
            type="button"
            className="nav-menu-btn nav-menu-btn--overlay"
            aria-label="Close navigation menu"
            onClick={() => closeMenu(true)}
          >
            <span className="nav-menu-btn-label">CLOSE</span>
            <HamburgerIcon open={true} />
          </button>
        </CornerBrackets>
      </div>

      <div className="nav-overlay-inner">
        <nav aria-label="Overlay navigation" className="nav-overlay-nav">
          <ol className="nav-overlay-list">
            {links.map((item, idx) => (
              <li
                key={item.key}
                className="nav-overlay-item"
                style={{ '--nav-item-index': idx } as React.CSSProperties}
              >
                <a
                  ref={idx === 0 ? firstLinkRef : undefined}
                  href={item.href}
                  className="nav-overlay-link"
                  onClick={(e) => handleLinkClick(e, item.href)}
                >
                  <span className="nav-overlay-index" aria-hidden="true">
                    {String(idx + 1).padStart(2, '0')}
                  </span>
                  <span className="nav-overlay-title section-heading-title">{item.label}</span>
                </a>
              </li>
            ))}
          </ol>
        </nav>

        <div className="nav-overlay-footer">
          <div className="nav-overlay-cta-wrap">
            {basePath === '' ? (
              <a
                href="#contact"
                className="nav-overlay-start-link"
                onClick={(e) => handleLinkClick(e, '#contact')}
              >
                Start a Project
              </a>
            ) : (
              <Link
                href="/#contact"
                className="nav-overlay-start-link"
                onClick={() => closeMenu(false)}
              >
                Start a Project
              </Link>
            )}
          </div>

          {hasContactDetails && (
            <div className="nav-overlay-meta">
              {trimmedEmail && (
                <a href={`mailto:${trimmedEmail}`} className="nav-overlay-meta-link">
                  {trimmedEmail}
                </a>
              )}
              {socialLinks.length > 0 && (
                <div className="nav-overlay-socials" aria-label="Social links">
                  {socialLinks.map((social) => (
                    <a
                      key={social.key}
                      href={social.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="nav-overlay-meta-link"
                    >
                      {social.label}
                    </a>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  )

  return (
    <>
      <CornerBrackets>
        <button
          ref={menuButtonRef}
          type="button"
          className="nav-menu-btn"
          aria-expanded={menuOpen}
          aria-controls="site-nav-dialog"
          aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
          onClick={toggleMenu}
        >
          <span className="nav-menu-btn-label">{menuOpen ? 'CLOSE' : 'MENU'}</span>
          <HamburgerIcon open={menuOpen} />
        </button>
      </CornerBrackets>

      {mounted ? createPortal(overlayContent, document.body) : null}
    </>
  )
}
