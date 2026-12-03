import Link from 'next/link'
import { redirect } from 'next/navigation'
import { count, desc, eq } from 'drizzle-orm'
import {
  auditLogs,
  db,
  emailDeliveries,
  heroStats,
  leads,
  media,
  pricingPlans,
  projects,
  services,
  teamMembers,
  testimonials,
} from '@/db'
import { getOptionalSession } from '@/lib/auth/permissions'

export const dynamic = 'force-dynamic'

export default async function AdminOverviewPage() {
  const actor = await getOptionalSession()
  if (!actor) {
    redirect('/login')
  }

  const [
    projPublished,
    projDraft,
    srvPublished,
    srvDraft,
    pricePublished,
    priceDraft,
    teamPublished,
    teamDraft,
    testPublished,
    testDraft,
    statPublished,
    statDraft,
    mediaTotal,
    leadsTotal,
    leadsNew,
    emailFailed,
    recentAudit,
  ] = await Promise.all([
    db.select({ value: count() }).from(projects).where(eq(projects.status, 'published')),
    db.select({ value: count() }).from(projects).where(eq(projects.status, 'draft')),
    db.select({ value: count() }).from(services).where(eq(services.status, 'published')),
    db.select({ value: count() }).from(services).where(eq(services.status, 'draft')),
    db.select({ value: count() }).from(pricingPlans).where(eq(pricingPlans.status, 'published')),
    db.select({ value: count() }).from(pricingPlans).where(eq(pricingPlans.status, 'draft')),
    db.select({ value: count() }).from(teamMembers).where(eq(teamMembers.status, 'published')),
    db.select({ value: count() }).from(teamMembers).where(eq(teamMembers.status, 'draft')),
    db.select({ value: count() }).from(testimonials).where(eq(testimonials.status, 'published')),
    db.select({ value: count() }).from(testimonials).where(eq(testimonials.status, 'draft')),
    db.select({ value: count() }).from(heroStats).where(eq(heroStats.status, 'published')),
    db.select({ value: count() }).from(heroStats).where(eq(heroStats.status, 'draft')),
    db.select({ value: count() }).from(media),
    db.select({ value: count() }).from(leads),
    db.select({ value: count() }).from(leads).where(eq(leads.status, 'new')),
    db.select({ value: count() }).from(emailDeliveries).where(eq(emailDeliveries.status, 'failed')),
    actor.user.role === 'admin'
      ? db.select().from(auditLogs).orderBy(desc(auditLogs.createdAt)).limit(8)
      : Promise.resolve([]),
  ])

  const cards = [
    {
      label: 'Projects',
      published: projPublished[0]?.value ?? 0,
      draft: projDraft[0]?.value ?? 0,
      href: '/admin/projects',
    },
    {
      label: 'Services',
      published: srvPublished[0]?.value ?? 0,
      draft: srvDraft[0]?.value ?? 0,
      href: '/admin/content?tab=services',
    },
    {
      label: 'Pricing Plans',
      published: pricePublished[0]?.value ?? 0,
      draft: priceDraft[0]?.value ?? 0,
      href: '/admin/content?tab=pricing',
    },
    {
      label: 'Team Members',
      published: teamPublished[0]?.value ?? 0,
      draft: teamDraft[0]?.value ?? 0,
      href: '/admin/content?tab=team',
    },
    {
      label: 'Testimonials',
      published: testPublished[0]?.value ?? 0,
      draft: testDraft[0]?.value ?? 0,
      href: '/admin/content?tab=testimonials',
    },
    {
      label: 'Hero Stats',
      published: statPublished[0]?.value ?? 0,
      draft: statDraft[0]?.value ?? 0,
      href: '/admin/content?tab=stats',
    },
  ]

  const totalMedia = mediaTotal[0]?.value ?? 0
  const totalLeads = leadsTotal[0]?.value ?? 0
  const newLeads = leadsNew[0]?.value ?? 0
  const failedEmails = emailFailed[0]?.value ?? 0

  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: 28 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 16 }}>
        <div>
          <h1 className="display" style={{ fontSize: 'clamp(1.8rem,4vw,2.4rem)', marginBottom: 6 }}>
            Dashboard Overview
          </h1>
          <p style={{ color: 'rgba(255,255,255,0.6)', fontSize: 14 }}>
            Signed in as {actor.user.name} ({actor.user.role}).
          </p>
        </div>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
          <Link
            href="/admin/projects"
            className="btn-primary"
            style={{ padding: '10px 18px', fontSize: 13 }}
          >
            Manage Projects
          </Link>
          <Link
            href="/admin/leads"
            className="btn-secondary"
            style={{ padding: '10px 18px', fontSize: 13 }}
          >
            Lead Inbox ({newLeads} new)
          </Link>
        </div>
      </div>

      {/* Operations summary */}
      <section aria-label="Operational metrics">
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit,minmax(200px,1fr))',
            gap: 14,
          }}
        >
          <Link
            href="/admin/leads"
            className="glass-dark"
            style={{ borderRadius: 16, padding: 20, textDecoration: 'none', color: 'inherit' }}
          >
            <div className="label" style={{ marginBottom: 8 }}>
              Leads
            </div>
            <div className="display" style={{ fontSize: '2rem' }}>
              {totalLeads}
            </div>
            <div style={{ fontSize: 12, color: '#93c5fd', marginTop: 4 }}>
              {newLeads} new enquiries
            </div>
          </Link>

          <Link
            href="/admin/media"
            className="glass-dark"
            style={{ borderRadius: 16, padding: 20, textDecoration: 'none', color: 'inherit' }}
          >
            <div className="label" style={{ marginBottom: 8 }}>
              Media Assets
            </div>
            <div className="display" style={{ fontSize: '2rem' }}>
              {totalMedia}
            </div>
            <div style={{ fontSize: 12, color: 'rgba(255,255,255,0.55)', marginTop: 4 }}>
              Cloudinary library
            </div>
          </Link>

          <Link
            href="/admin/leads"
            className="glass-dark"
            style={{ borderRadius: 16, padding: 20, textDecoration: 'none', color: 'inherit' }}
          >
            <div className="label" style={{ marginBottom: 8 }}>
              Failed Emails
            </div>
            <div
              className="display"
              style={{ fontSize: '2rem', color: failedEmails > 0 ? '#fca5a5' : 'inherit' }}
            >
              {failedEmails}
            </div>
            <div style={{ fontSize: 12, color: 'rgba(255,255,255,0.55)', marginTop: 4 }}>
              Resend delivery log
            </div>
          </Link>
        </div>
      </section>

      {/* Content counts */}
      <section aria-label="Content counts">
        <h2 className="display" style={{ fontSize: '1.35rem', marginBottom: 14 }}>
          Content Status
        </h2>
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit,minmax(190px,1fr))',
            gap: 14,
          }}
        >
          {cards.map((card) => (
            <Link
              key={card.label}
              href={card.href}
              className="glass-dark"
              style={{ borderRadius: 16, padding: 20, textDecoration: 'none', color: 'inherit' }}
            >
              <div className="label" style={{ marginBottom: 10 }}>
                {card.label}
              </div>
              <div
                style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}
              >
                <div>
                  <span className="display" style={{ fontSize: '1.8rem' }}>
                    {card.published}
                  </span>
                  <span style={{ fontSize: 12, color: '#86efac', marginLeft: 6 }}>published</span>
                </div>
                <div style={{ fontSize: 12, color: 'rgba(255,255,255,0.55)' }}>
                  {card.draft} draft
                </div>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* Recent Audit Activity (admin only) */}
      {actor.user.role === 'admin' && (
        <section aria-label="Recent audit events" style={{ minWidth: 0 }}>
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              marginBottom: 12,
            }}
          >
            <h2 className="display" style={{ fontSize: '1.35rem' }}>
              Recent Activity
            </h2>
            <Link href="/admin/audit" style={{ color: 'var(--accent-2)', fontSize: 13 }}>
              View full audit log →
            </Link>
          </div>
          <div className="glass-dark" style={{ borderRadius: 16, overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
              <thead>
                <tr style={{ borderBottom: '1px solid rgba(255,255,255,0.08)', textAlign: 'left' }}>
                  <th style={{ padding: '12px 16px', color: 'rgba(255,255,255,0.55)' }}>Action</th>
                  <th style={{ padding: '12px 16px', color: 'rgba(255,255,255,0.55)' }}>Entity</th>
                  <th style={{ padding: '12px 16px', color: 'rgba(255,255,255,0.55)' }}>Actor</th>
                  <th style={{ padding: '12px 16px', color: 'rgba(255,255,255,0.55)' }}>When</th>
                </tr>
              </thead>
              <tbody>
                {recentAudit.length === 0 ? (
                  <tr>
                    <td colSpan={4} style={{ padding: 16, color: 'rgba(255,255,255,0.5)' }}>
                      No audit activity recorded yet.
                    </td>
                  </tr>
                ) : (
                  recentAudit.map((row) => (
                    <tr key={row.id} style={{ borderBottom: '1px solid rgba(255,255,255,0.05)' }}>
                      <td style={{ padding: '11px 16px', fontFamily: 'monospace' }}>
                        {row.action}
                      </td>
                      <td style={{ padding: '11px 16px', color: 'rgba(255,255,255,0.75)' }}>
                        {row.entityType}
                      </td>
                      <td style={{ padding: '11px 16px', color: 'rgba(255,255,255,0.7)' }}>
                        {row.actorEmail || 'system'}
                      </td>
                      <td style={{ padding: '11px 16px', color: 'rgba(255,255,255,0.5)' }}>
                        {row.createdAt.toISOString().slice(0, 19).replace('T', ' ')}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  )
}
