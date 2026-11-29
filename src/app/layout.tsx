import type { Metadata } from 'next'
import type { ReactNode } from 'react'
import { Kanit, DM_Sans } from 'next/font/google'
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
  title: 'Stim Solutions — Where Tech Meets Creativity',
  description:
    'Stim Solutions — Where Tech Meets Creativity. A tech-creative agency building bold digital experiences.',
  icons: {
    icon: '/favicon.svg',
  },
  openGraph: {
    type: 'website',
    siteName: 'Stim Solutions',
    title: 'Stim Solutions — Where Tech Meets Creativity',
    description:
      'Stim Solutions — Where Tech Meets Creativity. A tech-creative agency building bold digital experiences.',
  },
}

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={`${kanit.variable} ${dmSans.variable}`}>
      <body>
        <MotionProvider>{children}</MotionProvider>
      </body>
    </html>
  )
}
