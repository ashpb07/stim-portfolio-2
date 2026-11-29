'use client'

import Link from 'next/link'
import BrandIconLink from '@/components/public/BrandIconLink'

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  return (
    <main
      style={{
        minHeight: '100vh',
        background: 'var(--black)',
        color: 'var(--white)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '48px 20px',
      }}
    >
      <div
        className="glass-dark"
        style={{
          maxWidth: 520,
          width: '100%',
          borderRadius: 'var(--r-lg)',
          padding: '36px 28px',
          textAlign: 'center',
        }}
      >
        <BrandIconLink />
        <div>
          <span className="label" style={{ display: 'inline-block', marginBottom: 12 }}>
            Service Unavailable
          </span>
        </div>
        <h1 className="display" style={{ fontSize: 'clamp(2rem,5vw,3rem)', marginBottom: 12 }}>
          Unable to Load Content
        </h1>
        <p
          style={{
            color: 'rgba(255,255,255,0.6)',
            fontSize: 14,
            lineHeight: 1.65,
            marginBottom: 24,
          }}
        >
          {error.message || 'An unexpected error occurred while loading data from the database.'}
        </p>
        <div style={{ display: 'flex', gap: 12, justifyContent: 'center', flexWrap: 'wrap' }}>
          <button type="button" onClick={reset} className="btn-primary">
            Try Again
          </button>
          <Link href="/login" className="btn-secondary">
            Admin Login
          </Link>
        </div>
      </div>
    </main>
  )
}
