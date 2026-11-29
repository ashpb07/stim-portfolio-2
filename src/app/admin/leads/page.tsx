import { redirect } from 'next/navigation'
import { getOptionalSession } from '@/lib/auth/permissions'

export const dynamic = 'force-dynamic'

export default async function AdminLeadsPlaceholderPage() {
  const actor = await getOptionalSession()
  if (!actor) redirect('/login')
  return (
    <div>
      <h1 className="display" style={{ fontSize: '2rem', marginBottom: 8 }}>
        Lead Inbox
      </h1>
      <p style={{ color: 'rgba(255,255,255,0.6)', fontSize: 14 }}>
        Lead inbox and Resend delivery tracking are wired in Phase 5.
      </p>
    </div>
  )
}
