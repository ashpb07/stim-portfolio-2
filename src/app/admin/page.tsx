import { redirect } from 'next/navigation'
import { getOptionalSession } from '@/lib/auth/permissions'

export const dynamic = 'force-dynamic'

export default async function AdminOverviewPage() {
  const actor = await getOptionalSession()
  if (!actor) {
    redirect('/login')
  }
  return (
    <div>
      <h1 className="display" style={{ fontSize: '2.2rem', marginBottom: 8 }}>
        Dashboard Overview
      </h1>
      <p style={{ color: 'rgba(255,255,255,0.6)', fontSize: 14 }}>
        Signed in as {actor.user.name} ({actor.user.role}).
      </p>
    </div>
  )
}
