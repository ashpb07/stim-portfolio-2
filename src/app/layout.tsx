import type { Metadata } from 'next'
import type { ReactNode } from 'react'
import { Kanit, DM_Sans, Inter } from 'next/font/google'
import MotionProvider from '@/components/public/MotionProvider'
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

function resolveMetadataBase(): URL {
  const raw =
    process.env.NEXT_PUBLIC_SITE_URL?.trim() ||
    (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : 'http://localhost:3000')
  try {
    return new URL(raw)
  } catch {
    return new URL('http://localhost:3000')
  }
}

export const metadata: Metadata = {
  metadataBase: resolveMetadataBase(),
  title: 'Stim Solutions — Build. Scale. Grow.',
  description:
    'Stim Solutions — Build. Scale. Grow. A tech-creative agency building bold digital experiences.',
  icons: {
    icon: [
      { url: '/brand/generated/favicon.ico', sizes: 'any' },
      { url: '/brand/generated/icon-32.png', sizes: '32x32', type: 'image/png' },
    ],
    apple: [{ url: '/brand/generated/apple-touch-icon.png', sizes: '180x180', type: 'image/png' }],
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

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={`${kanit.variable} ${dmSans.variable} ${inter.variable}`}>
      <body>
        <MotionProvider>{children}</MotionProvider>
      </body>
    </html>
  )
}
