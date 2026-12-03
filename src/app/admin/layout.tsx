import type { Metadata } from 'next'
import type { ReactNode } from 'react'
import { redirect } from 'next/navigation'
import AdminNav from '@/components/admin/AdminNav'
import { getOptionalSession } from '@/lib/auth/permissions'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'Admin — Stim Solutions',
  robots: { index: false, follow: false },
}

export default async function AdminLayout({ children }: { children: ReactNode }) {
  const actor = await getOptionalSession()
  if (!actor) {
    redirect('/login')
  }

  return (
    <div
      data-lenis-prevent
      className="flex flex-col lg:flex-row"
      style={{ minHeight: '100vh', background: '#050507', color: 'var(--white)' }}
    >
      <AdminNav user={actor.user} />
      <main style={{ flex: 1, minWidth: 0, maxWidth: 1240, padding: '28px 20px 64px' }}>
        {children}
      </main>
    </div>
  )
}
