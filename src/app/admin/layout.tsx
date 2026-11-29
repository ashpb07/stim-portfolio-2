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
    <div style={{ minHeight: '100vh', background: '#050507', color: 'var(--white)' }}>
      <AdminNav user={actor.user} />
      <main style={{ maxWidth: 1320, margin: '0 auto', padding: '28px 16px 64px' }}>
        {children}
      </main>
    </div>
  )
}
