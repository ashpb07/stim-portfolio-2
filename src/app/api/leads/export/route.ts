import { NextResponse, type NextRequest } from 'next/server'
import { and, desc, eq, ilike, or } from 'drizzle-orm'
import { db, leads, type LeadStatus } from '@/db'
import {
  ForbiddenError,
  requirePermission,
  UnauthorizedError,
  writeAuditLog,
} from '@/lib/auth/permissions'
import { buildLeadsCsv } from '@/lib/leads/csv'
import { getClientIp } from '@/lib/rate-limit'
import { leadStatusSchema } from '@/lib/validation/leads'

export async function GET(request: NextRequest) {
  let actor
  try {
    actor = await requirePermission('leads:export', request.headers)
  } catch (err) {
    if (err instanceof UnauthorizedError) {
      return NextResponse.json({ error: err.message }, { status: 401 })
    }
    if (err instanceof ForbiddenError) {
      return NextResponse.json({ error: err.message }, { status: 403 })
    }
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const statusParam = request.nextUrl.searchParams.get('status')?.trim() || ''
  const q = request.nextUrl.searchParams.get('q')?.trim() || ''

  const conditions = []
  const parsedStatus = leadStatusSchema.safeParse(statusParam)
  if (parsedStatus.success) {
    conditions.push(eq(leads.status, parsedStatus.data as LeadStatus))
  }
  if (q) {
    conditions.push(
      or(
        ilike(leads.name, `%${q}%`),
        ilike(leads.email, `%${q}%`),
        ilike(leads.company, `%${q}%`),
        ilike(leads.projectType, `%${q}%`),
        ilike(leads.message, `%${q}%`)
      )
    )
  }

  const rows = await db
    .select()
    .from(leads)
    .where(conditions.length > 0 ? and(...conditions) : undefined)
    .orderBy(desc(leads.createdAt))

  const csv = buildLeadsCsv(rows)

  await writeAuditLog({
    actor,
    action: 'leads.export',
    entityType: 'lead',
    details: { count: rows.length, status: statusParam || 'all' },
    ipAddress: getClientIp(request.headers),
  })

  return new NextResponse(csv, {
    status: 200,
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="stim-leads-${new Date().toISOString().slice(0, 10)}.csv"`,
      'Cache-Control': 'no-store',
    },
  })
}
