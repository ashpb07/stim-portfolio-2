import type { Metadata } from 'next'
import type { ReactNode } from 'react'
import { headers } from 'next/headers'
import { Kanit, DM_Sans, Inter, JetBrains_Mono } from 'next/font/google'
import MotionProvider from '@/components/public/MotionProvider'
import { isIndexingAllowed, resolveSiteUrl } from '@/lib/seo/indexing'
import '@/styles/variables.css'
import '@/styles/globals.css'

const kanit = Kanit({
  subsets: ['latin'],
  weight: ['300', '400', '500', '600', '700', '800', '900'],
  variable: '--font-kanit',
  display: 'swap',
})

const dmSans = DM_Sans({
  subsets: ['latin'],
  weight: ['300', '400', '500'],
  style: ['normal', 'italic'],
  variable: '--font-dm-sans',
  display: 'swap',
})

const inter = Inter({
  subsets: ['latin'],
  weight: ['500', '600', '700'],
  variable: '--font-inter',
  display: 'swap',
})

const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  weight: ['400', '500'],
  variable: '--font-jetbrains-mono',
  display: 'swap',
  preload: false,
})

export async function generateMetadata(): Promise<Metadata> {
  let requestHost: string | null = null
  try {
    const headerStore = await headers()
    requestHost = headerStore.get('x-forwarded-host') ?? headerStore.get('host')
  } catch {
    requestHost = null
  }

  const allowed = isIndexingAllowed(requestHost)

  return {
    metadataBase: new URL(resolveSiteUrl(requestHost)),
    title: 'Stim Solutions — Build. Scale. Grow.',
    description:
      'Stim Solutions — Build. Scale. Grow. A tech-creative agency building bold digital experiences.',
    robots: allowed ? { index: true, follow: true } : { index: false, follow: false },
    icons: {
      icon: [
        { url: '/brand/generated/favicon.ico', sizes: 'any' },
        { url: '/brand/generated/icon-32.png', sizes: '32x32', type: 'image/png' },
      ],
      apple: [
        { url: '/brand/generated/apple-touch-icon.png', sizes: '180x180', type: 'image/png' },
      ],
    },
    openGraph: {
      type: 'website',
      siteName: 'Stim Solutions',
      title: 'Stim Solutions — Build. Scale. Grow.',
      description:
        'Stim Solutions — Build. Scale. Grow. A tech-creative agency building bold digital experiences.',
      images: [
        {
          url: '/brand/generated/og-image.png',
          width: 1200,
          height: 630,
          alt: 'Stim Solutions — Build. Scale. Grow.',
        },
      ],
    },
    twitter: {
      card: 'summary_large_image',
      title: 'Stim Solutions — Build. Scale. Grow.',
      description:
        'Stim Solutions — Build. Scale. Grow. A tech-creative agency building bold digital experiences.',
      images: ['/brand/generated/og-image.png'],
    },
  }
}

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html
      lang="en"
      className={`${kanit.variable} ${dmSans.variable} ${inter.variable} ${jetbrainsMono.variable}`}
    >
      <body>
        <MotionProvider>{children}</MotionProvider>
      </body>
    </html>
  )
}
