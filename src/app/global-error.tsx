'use client'

import Link from 'next/link'

export default function GlobalError({
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  return (
    <html lang="en">
      <body
        style={{
          margin: 0,
          minHeight: '100vh',
          background: '#000000',
          color: '#ffffff',
          fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '48px 20px',
        }}
      >
        <main
          style={{
            maxWidth: 520,
            width: '100%',
            borderRadius: 24,
            border: '1px solid rgba(255,255,255,0.1)',
            background: '#111114',
            padding: '36px 28px',
            textAlign: 'center',
          }}
        >
          <span
            style={{
              display: 'inline-block',
              fontSize: 11,
              letterSpacing: '0.12em',
              textTransform: 'uppercase',
              color: '#34aadc',
              marginBottom: 12,
            }}
          >
            Application Error
          </span>
          <h1
            style={{
              fontSize: 'clamp(1.75rem, 4.5vw, 2.5rem)',
              margin: '0 0 12px',
              fontWeight: 700,
            }}
          >
            Something Went Wrong
          </h1>
          <p
            style={{
              color: 'rgba(255,255,255,0.65)',
              fontSize: 14,
              lineHeight: 1.65,
              margin: '0 0 24px',
            }}
          >
            An unexpected error occurred while rendering this page. Please try again.
          </p>
          <div style={{ display: 'flex', gap: 12, justifyContent: 'center', flexWrap: 'wrap' }}>
            <button
              type="button"
              onClick={reset}
              style={{
                border: 'none',
                borderRadius: 999,
                padding: '11px 22px',
                background: '#0071e3',
                color: '#ffffff',
                fontWeight: 600,
                fontSize: 14,
                cursor: 'pointer',
              }}
            >
              Try Again
            </button>
            <Link
              href="/"
              style={{
                borderRadius: 999,
                padding: '11px 22px',
                border: '1px solid rgba(255,255,255,0.18)',
                color: '#ffffff',
                textDecoration: 'none',
                fontWeight: 500,
                fontSize: 14,
              }}
            >
              Return Home
            </Link>
          </div>
        </main>
      </body>
    </html>
  )
}
