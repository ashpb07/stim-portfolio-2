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
            aria-label="Stim Solutions home"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 12,
              textDecoration: 'none',
            }}
          >
            <Image
              src="/brand/generated/icon-128.png"
              alt=""
              width={48}
              height={48}
              unoptimized
              style={{ width: 48, height: 48, display: 'block', flexShrink: 0 }}
            />
            <Image
              src="/brand/generated/wordmark-light.png"
              alt="Stim Solutions"
              width={440}
              height={40}
              unoptimized
              style={{ height: 18, width: 'auto', display: 'block' }}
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
