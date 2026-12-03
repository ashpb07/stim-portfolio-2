export default function ProjectsLoading() {
  return (
    <div
      style={{
        minHeight: '100vh',
        background: 'var(--black)',
        color: 'rgba(255,255,255,0.65)',
        padding: '96px clamp(20px,4vw,48px)',
      }}
    >
      <div style={{ maxWidth: 1080, margin: '0 auto' }}>
        <div
          style={{
            height: 16,
            width: 120,
            background: 'rgba(255,255,255,0.08)',
            borderRadius: 8,
            marginBottom: 16,
          }}
        />
        <div
          style={{
            height: 56,
            width: 320,
            maxWidth: '100%',
            background: 'rgba(255,255,255,0.08)',
            borderRadius: 12,
            marginBottom: 40,
          }}
        />
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit,minmax(280px,1fr))',
            gap: 24,
          }}
        >
          {[1, 2, 3].map((idx) => (
            <div
              key={idx}
              style={{
                height: 320,
                borderRadius: 24,
                background: 'rgba(255,255,255,0.04)',
                border: '1px solid rgba(255,255,255,0.08)',
              }}
            />
          ))}
        </div>
      </div>
    </div>
  )
}
