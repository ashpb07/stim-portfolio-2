'use client'

import Link from 'next/link'
import BrandIconLink from '@/components/public/BrandIconLink'

export default function ProjectDetailError({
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
        padding: 24,
      }}
    >
      <div
        className="glass-dark"
        style={{ maxWidth: 480, width: '100%', borderRadius: 24, padding: 32, textAlign: 'center' }}
      >
        <BrandIconLink />
        <h1 className="display" style={{ fontSize: '2rem', marginBottom: 12 }}>
          Unable to Load Project
        </h1>
        <p style={{ color: 'rgba(255,255,255,0.6)', fontSize: 14, marginBottom: 24 }}>
          An unexpected error occurred while loading this project. Please try again shortly.
        </p>
        <div style={{ display: 'flex', gap: 12, justifyContent: 'center' }}>
          <button type="button" onClick={reset} className="btn-primary">
            Retry
          </button>
          <Link href="/projects" className="btn-secondary">
            All Projects
          </Link>
        </div>
      </div>
    </main>
  )
}
