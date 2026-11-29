import Link from 'next/link'
import { redirect } from 'next/navigation'
import { and, count, desc, eq, ilike } from 'drizzle-orm'
import { auditLogs, db } from '@/db'
import { getOptionalSession, hasPermission } from '@/lib/auth/permissions'

export const dynamic = 'force-dynamic'

const PAGE_SIZE = 25

export default async function AdminAuditPage({
  searchParams,
}: {
  searchParams: Promise<{ entity?: string; action?: string; q?: string; page?: string }>
}) {
  const actor = await getOptionalSession()
  if (!actor) redirect('/login')
  if (!hasPermission(actor.user.role, 'audit:read')) redirect('/admin')

  const params = await searchParams
  const entity = params.entity?.trim() || ''
  const action = params.action?.trim() || ''
  const q = params.q?.trim() || ''
  const page = Math.max(1, Number(params.page) || 1)

  const conditions = []
  if (entity) conditions.push(eq(auditLogs.entityType, entity))
  if (action) conditions.push(ilike(auditLogs.action, `%${action}%`))
  if (q) conditions.push(ilike(auditLogs.actorEmail, `%${q}%`))

  const whereClause = conditions.length > 0 ? and(...conditions) : undefined

  const [rows, totalRows] = await Promise.all([
    db
      .select()
      .from(auditLogs)
      .where(whereClause)
      .orderBy(desc(auditLogs.createdAt))
      .limit(PAGE_SIZE)
      .offset((page - 1) * PAGE_SIZE),
    db.select({ value: count() }).from(auditLogs).where(whereClause),
  ])

  const total = totalRows[0]?.value ?? 0
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))

  return (
    <div style={{ display: 'grid', gap: 20 }}>
      <div>
        <h1 className="display" style={{ fontSize: '2rem', marginBottom: 4 }}>
          Audit Log
        </h1>
        <p style={{ color: 'rgba(255,255,255,0.58)', fontSize: 14 }}>
          Filterable record of content, media, settings, lead, and user administration events.
        </p>
      </div>

      <form
        method="GET"
        className="glass-dark"
        style={{
          borderRadius: 14,
          padding: 16,
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit,minmax(170px,1fr))',
          gap: 10,
          alignItems: 'end',
        }}
      >
        <div>
          <label
            htmlFor="aud-entity"
            className="label"
            style={{ display: 'block', marginBottom: 6 }}
          >
            Entity Type
          </label>
          <select id="aud-entity" name="entity" defaultValue={entity} className="c-input">
            <option value="" style={{ color: '#000' }}>
              All Entities
            </option>
            {[
              'project',
              'service',
              'pricing_plan',
              'team_member',
              'testimonial',
              'hero_stat',
              'media',
              'site_settings',
              'user',
              'invitation',
              'lead',
              'email_delivery',
            ].map((e) => (
              <option key={e} value={e} style={{ color: '#000' }}>
                {e}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label
            htmlFor="aud-action"
            className="label"
            style={{ display: 'block', marginBottom: 6 }}
          >
            Action Contains
          </label>
          <input
            id="aud-action"
            name="action"
            defaultValue={action}
            placeholder="e.g. publish"
            className="c-input"
          />
        </div>
        <div>
          <label
            htmlFor="aud-actor"
            className="label"
            style={{ display: 'block', marginBottom: 6 }}
          >
            Actor Email
          </label>
          <input
            id="aud-actor"
            name="q"
            defaultValue={q}
            placeholder="admin@..."
            className="c-input"
          />
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button
            type="submit"
            className="btn-primary"
            style={{ padding: '11px 18px', fontSize: 13 }}
          >
            Filter
          </button>
          <Link
            href="/admin/audit"
            className="btn-secondary"
            style={{ padding: '11px 16px', fontSize: 13 }}
          >
            Reset
          </Link>
        </div>
      </form>

      <div className="glass-dark" style={{ borderRadius: 16, overflowX: 'auto' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
          <thead>
            <tr style={{ borderBottom: '1px solid rgba(255,255,255,0.08)', textAlign: 'left' }}>
              <th style={{ padding: '12px 14px' }}>Timestamp</th>
              <th style={{ padding: '12px 14px' }}>Actor</th>
              <th style={{ padding: '12px 14px' }}>Action</th>
              <th style={{ padding: '12px 14px' }}>Entity</th>
              <th style={{ padding: '12px 14px' }}>Details</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr>
                <td colSpan={5} style={{ padding: 20, color: 'rgba(255,255,255,0.55)' }}>
                  No matching audit log entries.
                </td>
              </tr>
            ) : (
              rows.map((r) => (
                <tr key={r.id} style={{ borderBottom: '1px solid rgba(255,255,255,0.05)' }}>
                  <td
                    style={{
                      padding: '10px 14px',
                      whiteSpace: 'nowrap',
                      color: 'rgba(255,255,255,0.6)',
                    }}
                  >
                    {r.createdAt.toISOString().slice(0, 19).replace('T', ' ')}
                  </td>
                  <td style={{ padding: '10px 14px' }}>{r.actorEmail || 'system'}</td>
                  <td style={{ padding: '10px 14px', fontFamily: 'monospace' }}>{r.action}</td>
                  <td style={{ padding: '10px 14px' }}>
                    {r.entityType}
                    {r.entityId ? ` (${r.entityId.slice(0, 8)}…)` : ''}
                  </td>
                  <td
                    style={{
                      padding: '10px 14px',
                      color: 'rgba(255,255,255,0.6)',
                      fontFamily: 'monospace',
                      fontSize: 12,
                    }}
                  >
                    {JSON.stringify(r.details)}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          fontSize: 13,
        }}
      >
        <span style={{ color: 'rgba(255,255,255,0.55)' }}>
          Page {page} of {totalPages} ({total} entries)
        </span>
        <div style={{ display: 'flex', gap: 8 }}>
          {page > 1 && (
            <Link
              href={`/admin/audit?entity=${encodeURIComponent(entity)}&action=${encodeURIComponent(action)}&q=${encodeURIComponent(q)}&page=${page - 1}`}
              className="btn-secondary"
              style={{ padding: '6px 14px', fontSize: 12 }}
            >
              Previous
            </Link>
          )}
          {page < totalPages && (
            <Link
              href={`/admin/audit?entity=${encodeURIComponent(entity)}&action=${encodeURIComponent(action)}&q=${encodeURIComponent(q)}&page=${page + 1}`}
              className="btn-secondary"
              style={{ padding: '6px 14px', fontSize: 12 }}
            >
              Next
            </Link>
          )}
        </div>
      </div>
    </div>
  )
}
