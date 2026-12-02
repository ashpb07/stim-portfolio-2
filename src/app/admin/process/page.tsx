import { redirect } from 'next/navigation'
import { asc, eq } from 'drizzle-orm'
import { db, processSteps, siteSettings } from '@/db'
import { getOptionalSession, hasPermission } from '@/lib/auth/permissions'
import ProcessAdminClient from '@/components/admin/ProcessAdminClient'

export const dynamic = 'force-dynamic'

export default async function AdminProcessPage() {
  const actor = await getOptionalSession()
  if (!actor) redirect('/login')
  if (!hasPermission(actor.user.role, 'content:read')) redirect('/admin')

  const [stepRows, settingsRows] = await Promise.all([
    db
      .select()
      .from(processSteps)
      .orderBy(asc(processSteps.sortOrder), asc(processSteps.createdAt)),
    db
      .select({
        processTitle: siteSettings.processTitle,
        processSubtitle: siteSettings.processSubtitle,
      })
      .from(siteSettings)
      .where(eq(siteSettings.id, 1))
      .limit(1),
  ])

  return (
    <ProcessAdminClient
      steps={stepRows}
      sectionTitle={settingsRows[0]?.processTitle ?? 'How the work gets done'}
      sectionSubtitle={settingsRows[0]?.processSubtitle ?? ''}
      canEditSettings={hasPermission(actor.user.role, 'settings:write')}
    />
  )
}
