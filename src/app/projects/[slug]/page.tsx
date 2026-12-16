import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import Navbar from '@/components/public/Navbar'
import Footer from '@/components/public/Footer'
import MediaRenderer from '@/components/public/MediaRenderer'
import StartProjectTrigger from '@/components/public/StartProjectTrigger'
import {
  getProjectForPreview,
  getPublicHomeData,
  getPublicSiteSettings,
  getPublishedProjectBySlug,
} from '@/lib/services/public-content'
import { isSectionVisible } from '@/lib/sections/visibility'
import { getOptionalSession, hasPermission } from '@/lib/auth/permissions'

export const dynamic = 'force-dynamic'

interface ProjectDetailProps {
  params: Promise<{ slug: string }>
  searchParams: Promise<{ preview?: string }>
}

export async function generateMetadata({
  params,
  searchParams,
}: ProjectDetailProps): Promise<Metadata> {
  const settings = await getPublicSiteSettings().catch(() => null)
  const projectsEnabled = settings ? isSectionVisible(settings.sectionVisibility, 'projects') : true

  if (!projectsEnabled) {
    notFound()
  }

  const { slug } = await params
  const { preview } = await searchParams
  const project = await getPublishedProjectBySlug(slug)

  if (!project || preview === '1') {
    return {
      title: project ? `${project.title} (Preview) — Stim Solutions` : 'Project — Stim Solutions',
      robots: { index: false, follow: false },
    }
  }

  return {
    title: `${project.title} — Stim Solutions`,
    description: project.summary,
    alternates: { canonical: `/projects/${project.slug}` },
    openGraph: {
      title: `${project.title} — Stim Solutions`,
      description: project.summary,
      type: 'article',
    },
  }
}

export default async function ProjectDetailPage({ params, searchParams }: ProjectDetailProps) {
  const { slug } = await params
  const { preview } = await searchParams
  const wantsPreview = preview === '1'
  const actor = wantsPreview ? await getOptionalSession() : null
  const canPreview = Boolean(actor && hasPermission(actor.user.role, 'content:read'))

  const [homeData, project] = await Promise.all([
    getPublicHomeData(),
    canPreview ? getProjectForPreview(slug) : getPublishedProjectBySlug(slug),
  ])

  const projectsSectionEnabled = isSectionVisible(homeData.settings.sectionVisibility, 'projects')

  if (!projectsSectionEnabled && !canPreview) {
    notFound()
  }

  if (!project) {
    notFound()
  }

  if (project.status !== 'published' && !canPreview) {
    notFound()
  }

  const visibleSections = {
    about: true,
    process: homeData.processSteps.length > 0,
    services: homeData.services.length > 0,
    products: homeData.productsCollage.length > 0,
    projects: projectsSectionEnabled && homeData.projects.length > 0,
    pricing: homeData.pricingPlans.length > 0,
    team: homeData.teamMembers.length > 0,
    testimonials: homeData.testimonials.length > 0,
    contact: true,
  }

  return (
    <div
      data-nav-theme="dark"
      style={{ background: 'var(--black)', minHeight: '100vh', color: 'var(--white)' }}
    >
      <Navbar
        companyName={homeData.settings.companyName}
        tagline={homeData.settings.tagline}
        contactEmail={homeData.settings.contactEmail}
        socialLinks={homeData.settings.socialLinks}
        visibleSections={visibleSections}
        serviceTitles={homeData.services.map((s) => s.name)}
        basePath="/"
        initialTheme="dark"
      />

      <main
        id="main-content"
        style={{
          maxWidth: 1000,
          margin: '0 auto',
          padding: 'calc(var(--nav-height) + 32px) clamp(20px,4vw,48px) 120px',
        }}
      >
        {project.status === 'draft' && (
          <div
            role="status"
            style={{
              marginBottom: 24,
              padding: '10px 16px',
              borderRadius: 12,
              background: 'rgba(0,113,227,0.16)',
              border: '1px solid rgba(0,113,227,0.4)',
              fontSize: 13,
              color: '#93c5fd',
            }}
          >
            Draft Preview — This project is not publicly published yet.
          </div>
        )}

        <Link
          href="/projects"
          style={{
            display: 'inline-block',
            color: 'rgba(255,255,255,0.6)',
            fontSize: 13,
            marginBottom: 24,
            textDecoration: 'none',
          }}
        >
          ← Back to Case Studies
        </Link>

        <div style={{ marginBottom: 40 }}>
          <div
            style={{
              fontSize: 12,
              fontWeight: 600,
              letterSpacing: '0.12em',
              textTransform: 'uppercase',
              color: 'var(--accent-2)',
              marginBottom: 10,
            }}
          >
            {project.numberLabel} · {project.category}
          </div>
          <h1
            className="display hero-gradient"
            style={{
              fontSize: 'clamp(2.5rem,7vw,5rem)',
              textTransform: 'uppercase',
              marginBottom: 18,
            }}
          >
            {project.title}
          </h1>
          <p
            style={{
              color: 'rgba(255,255,255,0.72)',
              fontSize: '1.1rem',
              lineHeight: 1.75,
              maxWidth: 700,
            }}
          >
            {project.summary}
          </p>
        </div>

        {(project.clientName || project.deliverables.length > 0 || project.projectUrl) && (
          <div
            className="glass-dark"
            style={{
              borderRadius: 20,
              padding: 24,
              marginBottom: 40,
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit,minmax(180px,1fr))',
              gap: 20,
            }}
          >
            {project.clientName && (
              <div>
                <div className="label" style={{ marginBottom: 6 }}>
                  Client
                </div>
                <div style={{ fontSize: 15 }}>{project.clientName}</div>
              </div>
            )}
            {project.deliverables.length > 0 && (
              <div>
                <div className="label" style={{ marginBottom: 6 }}>
                  Deliverables
                </div>
                <div style={{ fontSize: 15, color: 'rgba(255,255,255,0.8)' }}>
                  {project.deliverables.join(' · ')}
                </div>
              </div>
            )}
            {project.projectUrl && (
              <div>
                <div className="label" style={{ marginBottom: 6 }}>
                  Live Link
                </div>
                <a
                  href={project.projectUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{ color: 'var(--accent-2)', fontSize: 15 }}
                >
                  Visit Project ↗
                </a>
              </div>
            )}
          </div>
        )}

        {project.description && project.description !== project.summary && (
          <div style={{ marginBottom: 48, maxWidth: 760 }}>
            <h2 className="display" style={{ fontSize: '1.6rem', marginBottom: 14 }}>
              Overview
            </h2>
            <p
              style={{
                color: 'rgba(255,255,255,0.7)',
                fontSize: 16,
                lineHeight: 1.8,
                whiteSpace: 'pre-line',
              }}
            >
              {project.description}
            </p>
          </div>
        )}

        {project.media.length > 0 && (
          <div style={{ display: 'grid', gap: 20 }}>
            {project.media.map((item) => (
              <div
                key={item.id}
                style={{
                  borderRadius: 24,
                  overflow: 'hidden',
                  border: '1px solid rgba(255,255,255,0.08)',
                }}
              >
                <MediaRenderer
                  asset={item.asset}
                  alt={item.asset.altText || project.title}
                  width={1400}
                  height={900}
                  style={{ width: '100%', maxHeight: 620, objectFit: 'cover', display: 'block' }}
                />
              </div>
            ))}
          </div>
        )}

        <div
          className="glass-dark"
          style={{
            marginTop: 56,
            borderRadius: 24,
            padding: 32,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 16,
          }}
        >
          <div>
            <h2 className="display" style={{ fontSize: '1.5rem', marginBottom: 6 }}>
              Have a Similar Project?
            </h2>
            <p style={{ color: 'rgba(255,255,255,0.6)', fontSize: 14 }}>
              Tell us about your goals and timeline.
            </p>
          </div>
          <StartProjectTrigger href="/#contact" className="btn-primary">
            Start a Project →
          </StartProjectTrigger>
        </div>
      </main>

      <Footer
        companyName={homeData.settings.companyName}
        footerTagline={homeData.settings.footerTagline}
        contactEmail={homeData.settings.contactEmail}
        contactWebsite={homeData.settings.contactWebsite}
        contactHours={homeData.settings.contactHours}
        socialLinks={homeData.settings.socialLinks}
        footerLinks={homeData.settings.footerLinks}
        services={homeData.services}
        visibleSections={visibleSections}
        basePath="/"
      />
    </div>
  )
}
