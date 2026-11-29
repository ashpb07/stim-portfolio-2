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

export const metadata: Metadata = {
  title: 'Stim Solutions',
  description:
    'Stim Solutions — Where Tech Meets Creativity. A tech-creative agency building bold digital experiences.',
  icons: {
    icon: '/favicon.svg',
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
