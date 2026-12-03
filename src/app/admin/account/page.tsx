import { redirect } from 'next/navigation'
import { getOptionalSession } from '@/lib/auth/permissions'
import AccountSecurityClient from '@/components/admin/AccountSecurityClient'

export const dynamic = 'force-dynamic'

export default async function AdminAccountPage() {
  const actor = await getOptionalSession()
  if (!actor) {
    redirect('/login')
  }

  return (
    <div>
      <h1 className="display" style={{ fontSize: '2rem', marginBottom: 8 }}>
        Account &amp; Security
      </h1>
      <p style={{ color: 'rgba(255,255,255,0.58)', fontSize: 14, marginBottom: 24 }}>
        Manage your password and active sessions.
      </p>
      <AccountSecurityClient
        email={actor.user.email}
        name={actor.user.name}
        role={actor.user.role}
      />
    </div>
  )
}
