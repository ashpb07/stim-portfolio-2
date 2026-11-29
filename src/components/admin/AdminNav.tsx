'use client'

import { useState } from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import {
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
  const [open, setOpen] = useState(false)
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
    <header
      style={{
        background: '#0a0a0c',
        borderBottom: '1px solid rgba(255,255,255,0.08)',
        position: 'sticky',
        top: 0,
        zIndex: 50,
      }}
    >
      <div
        style={{
          maxWidth: 1320,
          margin: '0 auto',
          padding: '0 16px',
          height: 60,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 12,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
          <Link
            href="/admin"
            style={{
              fontFamily: "var(--font-kanit), 'Kanit', sans-serif",
              fontWeight: 800,
              fontSize: 15,
              letterSpacing: '0.08em',
              textTransform: 'uppercase',
              color: '#fff',
              textDecoration: 'none',
              whiteSpace: 'nowrap',
            }}
          >
            Stim Admin
          </Link>
          <span
            style={{
              fontSize: 11,
              textTransform: 'uppercase',
              letterSpacing: '0.08em',
              padding: '3px 8px',
              borderRadius: 999,
              background: user.role === 'admin' ? 'rgba(0,113,227,0.2)' : 'rgba(255,255,255,0.08)',
              color: user.role === 'admin' ? '#93c5fd' : 'rgba(255,255,255,0.75)',
            }}
          >
            {user.role}
          </span>
        </div>

        <nav
          aria-label="Admin navigation"
          className="hidden lg:flex"
          style={{ alignItems: 'center', gap: 4, overflowX: 'auto' }}
        >
          {links.map((item) => {
            const active = pathname === item.href
            const Icon = item.icon
            return (
              <Link
                key={item.href}
                href={item.href}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                  padding: '7px 11px',
                  borderRadius: 8,
                  fontSize: 13,
                  whiteSpace: 'nowrap',
                  textDecoration: 'none',
                  color: active ? '#fff' : 'rgba(255,255,255,0.62)',
                  background: active ? 'rgba(255,255,255,0.1)' : 'transparent',
                }}
              >
                <Icon size={14} aria-hidden="true" />
                {item.label}
              </Link>
            )
          })}
        </nav>

        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <Link
            href="/"
            target="_blank"
            style={{
              fontSize: 12,
              color: 'rgba(255,255,255,0.65)',
              textDecoration: 'none',
              whiteSpace: 'nowrap',
            }}
          >
            View Site ↗
          </Link>
          <button
            type="button"
            onClick={handleSignOut}
            disabled={signingOut}
            aria-label="Sign out"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              padding: '7px 12px',
              borderRadius: 8,
              border: '1px solid rgba(255,255,255,0.14)',
              background: 'transparent',
              color: 'rgba(255,255,255,0.85)',
              fontSize: 12,
              cursor: 'pointer',
            }}
          >
            <LogOut size={14} aria-hidden="true" />
            <span className="hidden sm:inline">{signingOut ? 'Signing out…' : 'Sign Out'}</span>
          </button>

          <button
            type="button"
            className="lg:hidden"
            aria-label={open ? 'Close admin menu' : 'Open admin menu'}
            aria-expanded={open}
            onClick={() => setOpen((prev) => !prev)}
            style={{
              padding: 7,
              borderRadius: 8,
              border: '1px solid rgba(255,255,255,0.14)',
              background: 'transparent',
              color: '#fff',
              cursor: 'pointer',
            }}
          >
            {open ? <X size={18} /> : <Menu size={18} />}
          </button>
        </div>
      </div>

      {open && (
        <nav
          aria-label="Mobile admin navigation"
          className="lg:hidden"
          style={{
            padding: '12px 16px 16px',
            borderTop: '1px solid rgba(255,255,255,0.08)',
            display: 'grid',
            gap: 6,
          }}
        >
          <div style={{ fontSize: 12, color: 'rgba(255,255,255,0.5)', paddingBottom: 4 }}>
            Signed in as {user.name} ({user.role})
          </div>
          {links.map((item) => {
            const active = pathname === item.href
            const Icon = item.icon
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setOpen(false)}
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
        </nav>
      )}
    </header>
  )
}
