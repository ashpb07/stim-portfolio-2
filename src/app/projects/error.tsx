'use client'

import Link from 'next/link'
import BrandIconLink from '@/components/public/BrandIconLink'

export default function ProjectsError({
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
        style={{ maxWidth: 480, width: '100%', borderRadius: 24, padding: 32, textAlign: 'center' }}
      >
        <BrandIconLink />
        <h1 className="display" style={{ fontSize: '2rem', marginBottom: 12 }}>
          Failed to Load Projects
        </h1>
        <p
          style={{
            color: 'rgba(255,255,255,0.6)',
            fontSize: 14,
            lineHeight: 1.6,
            marginBottom: 24,
          }}
        >
          {error.message || 'Could not load project portfolio data.'}
        </p>
        <div style={{ display: 'flex', gap: 12, justifyContent: 'center' }}>
          <button type="button" onClick={reset} className="btn-primary">
            Retry
          </button>
          <Link href="/" className="btn-secondary">
            Home
          </Link>
        </div>
      </div>
    </main>
  )
}
