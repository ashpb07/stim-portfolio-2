export default function Loading() {
  return (
    <div
      style={{
        minHeight: '100vh',
        background: 'var(--black)',
        color: 'rgba(255,255,255,0.65)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        fontFamily: 'var(--font-dm-sans), sans-serif',
      }}
    >
      <div style={{ textAlign: 'center' }}>
        <div
          style={{
            width: 36,
            height: 36,
            borderRadius: '50%',
            border: '2px solid rgba(255,255,255,0.12)',
            borderTopColor: 'var(--accent)',
            margin: '0 auto 14px',
            animation: 'spin 0.9s linear infinite',
          }}
        />
        <p style={{ fontSize: 13, letterSpacing: '0.08em', textTransform: 'uppercase' }}>
          Loading Stim Solutions…
        </p>
      </div>
    </div>
  )
}
