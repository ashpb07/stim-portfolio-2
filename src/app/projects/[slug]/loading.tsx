export default function ProjectDetailLoading() {
  return (
    <div style={{ minHeight: '100vh', background: 'var(--black)', padding: '96px 24px' }}>
      <div style={{ maxWidth: 1000, margin: '0 auto' }}>
        <div
          style={{
            height: 48,
            width: 360,
            maxWidth: '100%',
            background: 'rgba(255,255,255,0.08)',
            borderRadius: 12,
            marginBottom: 24,
          }}
        />
        <div
          style={{
            height: 400,
            borderRadius: 24,
            background: 'rgba(255,255,255,0.04)',
            border: '1px solid rgba(255,255,255,0.08)',
          }}
        />
      </div>
    </div>
  )
}
