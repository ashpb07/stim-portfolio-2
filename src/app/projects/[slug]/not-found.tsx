import Link from 'next/link'
import BrandIconLink from '@/components/public/BrandIconLink'

export default function ProjectNotFound() {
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
        textAlign: 'center',
      }}
    >
      <div style={{ maxWidth: 460 }}>
        <BrandIconLink />
        <div>
          <span className="label" style={{ display: 'inline-block', marginBottom: 12 }}>
            404
          </span>
        </div>
        <h1
          className="display hero-gradient"
          style={{ fontSize: 'clamp(2.5rem,6vw,4rem)', marginBottom: 14 }}
        >
          Project Not Found
        </h1>
        <p
          style={{
            color: 'rgba(255,255,255,0.6)',
            fontSize: 15,
            lineHeight: 1.7,
            marginBottom: 24,
          }}
        >
          This case study does not exist or has not been published yet.
        </p>
        <Link href="/projects" className="btn-primary">
          Back to Case Studies
        </Link>
      </div>
    </main>
  )
}
