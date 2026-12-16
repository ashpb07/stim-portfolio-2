import { redirect } from 'next/navigation'
import { and, asc, count, desc, eq, ilike, inArray, or } from 'drizzle-orm'
import { db, emailDeliveries, leadNotes, leads, user as userTable, type LeadStatus } from '@/db'
import { getOptionalSession, hasPermission } from '@/lib/auth/permissions'
import { leadStatusSchema } from '@/lib/validation/leads'
import LeadsInboxClient, {
  type LeadEmailItem,
  type LeadNoteItem,
} from '@/components/admin/LeadsInboxClient'

export const dynamic = 'force-dynamic'

const PAGE_SIZE = 20

export default async function AdminLeadsPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; q?: string; page?: string }>
}) {
  const actor = await getOptionalSession()
  if (!actor) redirect('/login')
  if (!hasPermission(actor.user.role, 'leads:read')) redirect('/admin')

  const params = await searchParams
  const statusFilter = params.status?.trim() || ''
  const queryFilter = params.q?.trim() || ''
  const page = Math.max(1, Number(params.page) || 1)

  const conditions = []
  const parsedStatus = leadStatusSchema.safeParse(statusFilter)
  if (parsedStatus.success) {
    conditions.push(eq(leads.status, parsedStatus.data as LeadStatus))
  }
  if (queryFilter) {
    conditions.push(
      or(
        ilike(leads.name, `%${queryFilter}%`),
        ilike(leads.email, `%${queryFilter}%`),
        ilike(leads.company, `%${queryFilter}%`),
        ilike(leads.projectType, `%${queryFilter}%`),
        ilike(leads.message, `%${queryFilter}%`)
      )
    )
  }

  const whereClause = conditions.length > 0 ? and(...conditions) : undefined

  const [leadRows, totalRows] = await Promise.all([
    db
      .select()
      .from(leads)
      .where(whereClause)
      .orderBy(desc(leads.createdAt))
      .limit(PAGE_SIZE)
      .offset((page - 1) * PAGE_SIZE),
    db.select({ value: count() }).from(leads).where(whereClause),
  ])

  const leadIds = leadRows.map((l) => l.id)
  const [noteRows, deliveryRows] =
    leadIds.length > 0
      ? await Promise.all([
          db
            .select({
              id: leadNotes.id,
              leadId: leadNotes.leadId,
              body: leadNotes.body,
              createdAt: leadNotes.createdAt,
              authorEmail: userTable.email,
            })
            .from(leadNotes)
            .leftJoin(userTable, eq(leadNotes.authorId, userTable.id))
            .where(inArray(leadNotes.leadId, leadIds))
            .orderBy(asc(leadNotes.createdAt)),
          db
            .select()
            .from(emailDeliveries)
            .where(inArray(emailDeliveries.leadId, leadIds))
            .orderBy(desc(emailDeliveries.lastAttemptAt)),
        ])
      : [[], []]

  const notesByLead = new Map<string, LeadNoteItem[]>()
  for (const n of noteRows) {
    const arr = notesByLead.get(n.leadId) ?? []
    arr.push({
      id: n.id,
      body: n.body,
      authorEmail: n.authorEmail || 'staff',
      createdAt: n.createdAt.toISOString(),
    })
    notesByLead.set(n.leadId, arr)
  }

  const deliveriesByLead = new Map<string, LeadEmailItem[]>()
  for (const d of deliveryRows) {
    if (!d.leadId) continue
    const arr = deliveriesByLead.get(d.leadId) ?? []
    arr.push({
      id: d.id,
      kind: d.kind,
      recipientEmail: d.recipientEmail,
      status: d.status,
      errorMessage: d.errorMessage,
      attempts: d.attempts,
      lastAttemptAt: d.lastAttemptAt.toISOString(),
    })
    deliveriesByLead.set(d.leadId, arr)
  }

  const totalCount = totalRows[0]?.value ?? 0
  const totalPages = Math.max(1, Math.ceil(totalCount / PAGE_SIZE))

  return (
    <LeadsInboxClient
      leads={leadRows.map((l) => ({
        id: l.id,
        name: l.name,
        email: l.email,
        company: l.company ?? null,
        projectType: l.projectType,
        message: l.message,
        status: l.status,
        createdAt: l.createdAt.toISOString(),
        notes: notesByLead.get(l.id) ?? [],
        deliveries: deliveriesByLead.get(l.id) ?? [],
      }))}
      canDelete={hasPermission(actor.user.role, 'leads:delete')}
      statusFilter={statusFilter}
      queryFilter={queryFilter}
      page={page}
      totalPages={totalPages}
      totalCount={totalCount}
    />
  )
}
