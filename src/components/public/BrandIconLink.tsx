import Image from 'next/image'
import Link from 'next/link'

export default function BrandIconLink({ href = '/' }: { href?: string }) {
  return (
    <Link
      href={href}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: 18,
        padding: 10,
        borderRadius: 20,
        background: 'rgba(245, 245, 247, 0.94)',
        textDecoration: 'none',
      }}
    >
      <Image
        src="/brand/generated/icon-128.png"
        alt="Stim Solutions"
        width={64}
        height={64}
        unoptimized
        style={{ width: 64, height: 64, display: 'block' }}
      />
    </Link>
  )
}
