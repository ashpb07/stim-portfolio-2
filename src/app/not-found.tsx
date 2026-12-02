import Link from 'next/link'
import BrandIconLink from '@/components/public/BrandIconLink'

export default function NotFound() {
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
        textAlign: 'center',
      }}
    >
      <div style={{ maxWidth: 480 }}>
        <BrandIconLink />
        <div>
          <span className="label" style={{ display: 'inline-block', marginBottom: 12 }}>
            404
          </span>
        </div>
        <h1
          className="display hero-gradient"
          style={{ fontSize: 'clamp(3rem,8vw,5rem)', marginBottom: 16 }}
        >
          Page Not Found
        </h1>
        <p
          style={{
            color: 'rgba(255,255,255,0.6)',
            fontSize: 15,
            lineHeight: 1.7,
            marginBottom: 28,
          }}
        >
          The page you are looking for does not exist or has been moved.
        </p>
        <Link href="/" className="btn-primary">
          Back to Home
        </Link>
      </div>
    </main>
  )
}
