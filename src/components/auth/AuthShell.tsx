import Image from 'next/image'
import Link from 'next/link'
import type { ReactNode } from 'react'

interface AuthShellProps {
  title: string
  subtitle: string
  children: ReactNode
}

export default function AuthShell({ title, subtitle, children }: AuthShellProps) {
  return (
    <main
      style={{
        minHeight: '100vh',
        background: 'var(--black)',
        color: 'var(--white)',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '32px 16px',
        position: 'relative',
        overflow: 'hidden',
      }}
    >
      <div
        className="orb"
        style={{
          width: 480,
          height: 480,
          background: 'radial-gradient(circle, rgba(0,113,227,0.12) 0%, transparent 70%)',
          top: -160,
          left: '50%',
          transform: 'translateX(-50%)',
        }}
      />

      <div style={{ width: '100%', maxWidth: 440, position: 'relative', zIndex: 2 }}>
        <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 24 }}>
          <Link
            href="/"
            style={{
              display: 'inline-block',
              textDecoration: 'none',
              background: 'rgba(245, 245, 247, 0.96)',
              borderRadius: 20,
              padding: '14px 24px',
            }}
          >
            <Image
              src="/brand/generated/logo-full.png"
              alt="Stim Solutions — Build. Scale. Grow."
              width={371}
              height={320}
              unoptimized
              style={{ width: 148, height: 'auto', display: 'block' }}
            />
          </Link>
        </div>

        <div
          className="glass-dark"
          style={{
            borderRadius: 'var(--r-lg)',
            padding: 'clamp(24px,4vw,36px)',
          }}
        >
          <h1 className="display" style={{ fontSize: '2rem', marginBottom: 8 }}>
            {title}
          </h1>
          <p
            style={{
              color: 'rgba(255,255,255,0.58)',
              fontSize: 14,
              lineHeight: 1.6,
              marginBottom: 24,
            }}
          >
            {subtitle}
          </p>
          {children}
        </div>

        <div style={{ textAlign: 'center', marginTop: 20 }}>
          <Link
            href="/"
            style={{ color: 'rgba(255,255,255,0.5)', fontSize: 13, textDecoration: 'none' }}
          >
            ← Return to website
          </Link>
        </div>
      </div>
    </main>
  )
}
