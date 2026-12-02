'use client'

import { useState } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import {
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  FileText,
  FolderKanban,
  Image as ImageIcon,
  Inbox,
  LayoutDashboard,
  Lock,
  LogOut,
  Menu,
  Settings,
  Shield,
  Users,
  X,
} from 'lucide-react'
import { authClient } from '@/lib/auth/client'
import type { UserRole } from '@/db/schema'

interface AdminNavProps {
  user: {
    name: string
    email: string
    role: UserRole
  }
}

export default function AdminNav({ user }: AdminNavProps) {
  const pathname = usePathname()
  const router = useRouter()
  const [mobileOpen, setMobileOpen] = useState(false)
  const [collapsed, setCollapsed] = useState(false)
  const [signingOut, setSigningOut] = useState(false)

  const links = [
    { href: '/admin', label: 'Overview', icon: LayoutDashboard, adminOnly: false },
    { href: '/admin/content', label: 'Content CMS', icon: FileText, adminOnly: false },
    { href: '/admin/projects', label: 'Projects', icon: FolderKanban, adminOnly: false },
    { href: '/admin/media', label: 'Media Library', icon: ImageIcon, adminOnly: false },
    { href: '/admin/leads', label: 'Lead Inbox', icon: Inbox, adminOnly: false },
    { href: '/admin/settings', label: 'Site Settings', icon: Settings, adminOnly: true },
    { href: '/admin/users', label: 'Users & Invites', icon: Users, adminOnly: true },
    { href: '/admin/audit', label: 'Audit Log', icon: Shield, adminOnly: true },
    { href: '/admin/account', label: 'Security', icon: Lock, adminOnly: false },
  ].filter((item) => !item.adminOnly || user.role === 'admin')

  const handleSignOut = async () => {
    setSigningOut(true)
    try {
      await authClient.signOut()
      router.push('/login')
      router.refresh()
    } finally {
      setSigningOut(false)
    }
  }

  return (
    <>
      {/* Desktop Sidebar */}
      <aside
        aria-label="Admin sidebar"
        className="hidden lg:flex"
        style={{
          width: collapsed ? 76 : 248,
          flexShrink: 0,
          flexDirection: 'column',
          justifyContent: 'space-between',
          background: '#0a0a0c',
          borderRight: '1px solid rgba(255,255,255,0.08)',
          padding: collapsed ? '16px 10px' : '16px 14px',
          position: 'sticky',
          top: 0,
          height: '100vh',
          transition: 'width 0.2s ease',
        }}
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: collapsed ? 'center' : 'space-between',
              gap: 8,
            }}
          >
            <Link
              href="/admin"
              aria-label="Stim Solutions Admin"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 8,
                textDecoration: 'none',
                background: 'rgba(245, 245, 247, 0.94)',
                borderRadius: 999,
                padding: collapsed ? '6px' : '5px 12px 5px 8px',
                minWidth: 0,
              }}
            >
              <Image
                src="/brand/generated/icon-64.png"
                alt={collapsed ? 'Stim Solutions Admin' : ''}
                width={26}
                height={26}
                unoptimized
                style={{ width: 26, height: 26, display: 'block', flexShrink: 0 }}
              />
              {!collapsed && (
                <Image
                  src="/brand/generated/wordmark.png"
                  alt="Stim Solutions"
                  width={440}
                  height={40}
                  unoptimized
                  style={{ height: 12, width: 'auto', display: 'block' }}
                />
              )}
            </Link>

            {!collapsed && (
              <button
                type="button"
                aria-label="Collapse sidebar"
                onClick={() => setCollapsed(true)}
                style={{
                  padding: 6,
                  borderRadius: 8,
                  border: '1px solid rgba(255,255,255,0.12)',
                  background: 'transparent',
                  color: 'rgba(255,255,255,0.7)',
                  cursor: 'pointer',
                  flexShrink: 0,
                }}
              >
                <ChevronLeft size={16} />
              </button>
            )}
          </div>

          {collapsed && (
            <button
              type="button"
              aria-label="Expand sidebar"
              onClick={() => setCollapsed(false)}
              style={{
                padding: 6,
                borderRadius: 8,
                border: '1px solid rgba(255,255,255,0.12)',
                background: 'transparent',
                color: 'rgba(255,255,255,0.7)',
                cursor: 'pointer',
                alignSelf: 'center',
              }}
            >
              <ChevronRight size={16} />
            </button>
          )}

          <nav aria-label="Admin navigation" style={{ display: 'grid', gap: 4 }}>
            {links.map((item) => {
              const active = pathname === item.href
              const Icon = item.icon
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  title={collapsed ? item.label : undefined}
                  aria-label={collapsed ? item.label : undefined}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: collapsed ? 'center' : 'flex-start',
                    gap: 10,
                    padding: collapsed ? '10px' : '9px 12px',
                    borderRadius: 10,
                    fontSize: 13,
                    textDecoration: 'none',
                    color: active ? '#fff' : 'rgba(255,255,255,0.68)',
                    background: active ? 'rgba(0,113,227,0.22)' : 'transparent',
                    border: active ? '1px solid rgba(0,113,227,0.4)' : '1px solid transparent',
                  }}
                >
                  <Icon size={16} aria-hidden="true" style={{ flexShrink: 0 }} />
                  {!collapsed && <span>{item.label}</span>}
                </Link>
              )
            })}
          </nav>
        </div>

        <div
          style={{
            display: 'grid',
            gap: 8,
            borderTop: '1px solid rgba(255,255,255,0.08)',
            paddingTop: 12,
          }}
        >
          {!collapsed && (
            <div
              style={{
                fontSize: 12,
                color: 'rgba(255,255,255,0.6)',
                padding: '0 4px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 6,
              }}
            >
              <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {user.name}
              </span>
              <span
                style={{
                  fontSize: 10,
                  textTransform: 'uppercase',
                  padding: '2px 7px',
                  borderRadius: 999,
                  background:
                    user.role === 'admin' ? 'rgba(0,113,227,0.2)' : 'rgba(255,255,255,0.08)',
                  color: user.role === 'admin' ? '#93c5fd' : 'rgba(255,255,255,0.75)',
                }}
              >
                {user.role}
              </span>
            </div>
          )}

          <Link
            href="/"
            target="_blank"
            title={collapsed ? 'View Site' : undefined}
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: collapsed ? 'center' : 'flex-start',
              gap: 8,
              padding: '8px 10px',
              borderRadius: 8,
              fontSize: 12,
              color: 'rgba(255,255,255,0.7)',
              textDecoration: 'none',
            }}
          >
            <ExternalLink size={14} aria-hidden="true" />
            {!collapsed && <span>View Public Site</span>}
          </Link>

          <button
            type="button"
            onClick={handleSignOut}
            disabled={signingOut}
            aria-label="Sign out"
            title={collapsed ? 'Sign Out' : undefined}
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: collapsed ? 'center' : 'flex-start',
              gap: 8,
              padding: '8px 10px',
              borderRadius: 8,
              border: '1px solid rgba(255,255,255,0.14)',
              background: 'transparent',
              color: 'rgba(255,255,255,0.85)',
              fontSize: 12,
              cursor: 'pointer',
            }}
          >
            <LogOut size={14} aria-hidden="true" />
            {!collapsed && <span>{signingOut ? 'Signing out…' : 'Sign Out'}</span>}
          </button>
        </div>
      </aside>

      {/* Mobile Header + Drawer */}
      <header
        className="lg:hidden"
        style={{
          background: '#0a0a0c',
          borderBottom: '1px solid rgba(255,255,255,0.08)',
          position: 'sticky',
          top: 0,
          zIndex: 50,
          width: '100%',
        }}
      >
        <div
          style={{
            padding: '0 14px',
            height: 58,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 8,
          }}
        >
          <Link
            href="/admin"
            aria-label="Stim Solutions Admin"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 7,
              textDecoration: 'none',
              background: 'rgba(245, 245, 247, 0.94)',
              borderRadius: 999,
              padding: '4px 10px 4px 6px',
              minWidth: 0,
            }}
          >
            <Image
              src="/brand/generated/icon-64.png"
              alt=""
              width={22}
              height={22}
              unoptimized
              style={{ width: 22, height: 22, display: 'block', flexShrink: 0 }}
            />
            <Image
              src="/brand/generated/wordmark.png"
              alt="Stim Solutions"
              width={440}
              height={40}
              unoptimized
              style={{
                height: 11,
                width: 'auto',
                maxWidth: 120,
                objectFit: 'contain',
                display: 'block',
              }}
            />
          </Link>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <button
              type="button"
              onClick={handleSignOut}
              disabled={signingOut}
              aria-label="Sign out"
              style={{
                padding: 7,
                borderRadius: 8,
                border: '1px solid rgba(255,255,255,0.14)',
                background: 'transparent',
                color: 'rgba(255,255,255,0.85)',
                cursor: 'pointer',
              }}
            >
              <LogOut size={16} aria-hidden="true" />
            </button>
            <button
              type="button"
              aria-label={mobileOpen ? 'Close admin menu' : 'Open admin menu'}
              aria-expanded={mobileOpen}
              onClick={() => setMobileOpen((prev) => !prev)}
              style={{
                padding: 7,
                borderRadius: 8,
                border: '1px solid rgba(255,255,255,0.14)',
                background: 'transparent',
                color: '#fff',
                cursor: 'pointer',
              }}
            >
              {mobileOpen ? <X size={18} /> : <Menu size={18} />}
            </button>
          </div>
        </div>

        {mobileOpen && (
          <nav
            aria-label="Mobile admin navigation"
            style={{
              padding: '12px 16px 16px',
              borderTop: '1px solid rgba(255,255,255,0.08)',
              display: 'grid',
              gap: 6,
            }}
          >
            <div style={{ fontSize: 12, color: 'rgba(255,255,255,0.55)', paddingBottom: 4 }}>
              Signed in as {user.name} ({user.role})
            </div>
            {links.map((item) => {
              const active = pathname === item.href
              const Icon = item.icon
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 8,
                    padding: '9px 12px',
                    borderRadius: 8,
                    fontSize: 14,
                    textDecoration: 'none',
                    color: active ? '#fff' : 'rgba(255,255,255,0.72)',
                    background: active ? 'rgba(255,255,255,0.1)' : 'transparent',
                  }}
                >
                  <Icon size={16} aria-hidden="true" />
                  {item.label}
                </Link>
              )
            })}
            <Link
              href="/"
              target="_blank"
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                padding: '9px 12px',
                fontSize: 13,
                color: 'rgba(255,255,255,0.65)',
                textDecoration: 'none',
              }}
            >
              <ExternalLink size={15} aria-hidden="true" />
              View Public Site
            </Link>
          </nav>
        )}
      </header>
    </>
  )
}
