import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import Navbar from '@/components/public/Navbar'
import Footer from '@/components/public/Footer'
import MediaRenderer from '@/components/public/MediaRenderer'
import { formatProjectCardNumber } from '@/lib/projects/gallery-motion'
import { isSectionVisible } from '@/lib/sections/visibility'
import {
  getPublicHomeData,
  getPublicSiteSettings,
  getPublishedProjects,
} from '@/lib/services/public-content'
import { isDatabaseConfigured } from '@/db'

export const dynamic = 'force-dynamic'

export async function generateMetadata(): Promise<Metadata> {
  if (isDatabaseConfigured()) {
    try {
      const settings = await getPublicSiteSettings()
      if (!isSectionVisible(settings.sectionVisibility, 'projects')) {
        notFound()
      }
    } catch (err) {
      if (
        err &&
        typeof err === 'object' &&
        'digest' in err &&
        String((err as { digest?: unknown }).digest).includes('NEXT_HTTP_ERROR_FALLBACK;404')
      ) {
        throw err
      }
      // Fall through to default metadata if settings lookup fails
    }
  }

  return {
    title: 'Projects — Stim Solutions',
    description: 'Selected case studies and digital products crafted by Stim Solutions.',
    alternates: { canonical: '/projects' },
  }
}

export default async function ProjectsIndexPage() {
  const [projects, homeData] = await Promise.all([getPublishedProjects(), getPublicHomeData()])

  if (!isSectionVisible(homeData.settings.sectionVisibility, 'projects')) {
    notFound()
  }

  const visibleSections = {
    about: true,
    process: homeData.processSteps.length > 0,
    services: homeData.services.length > 0,
    products: homeData.productsCollage.length > 0,
    projects: projects.length > 0,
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
          maxWidth: 1080,
          margin: '0 auto',
          padding: 'calc(var(--nav-height) + 40px) clamp(20px,4vw,48px) 120px',
        }}
      >
        <div style={{ marginBottom: 56 }}>
          <span className="label" style={{ display: 'inline-block', marginBottom: 14 }}>
            Portfolio
          </span>
          <h1
            className="display hero-gradient"
            style={{
              fontSize: 'clamp(3rem,8vw,6rem)',
              textTransform: 'uppercase',
              marginBottom: 16,
            }}
          >
            Case Studies
          </h1>
          <p
            style={{ color: 'rgba(255,255,255,0.6)', maxWidth: 540, lineHeight: 1.7, fontSize: 16 }}
          >
            A closer look at the products, brands, and platforms we have engineered.
          </p>
        </div>

        {projects.length === 0 ? (
          <div
            className="glass-dark"
            style={{
              borderRadius: 'var(--r-xl)',
              padding: '56px 28px',
              textAlign: 'center',
            }}
          >
            <h2 className="display" style={{ fontSize: '1.75rem', marginBottom: 12 }}>
              Case Studies Coming Soon
            </h2>
            <p
              style={{
                color: 'rgba(255,255,255,0.58)',
                maxWidth: 440,
                margin: '0 auto 24px',
                lineHeight: 1.7,
                fontSize: 15,
              }}
            >
              We are currently curating and publishing our verified client work. Reach out directly
              if you would like to request relevant case studies.
            </p>
            <Link href="/#contact" className="btn-primary">
              Start a Conversation
            </Link>
          </div>
        ) : (
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit,minmax(300px,1fr))',
              gap: 24,
            }}
          >
            {projects.map((project, index) => {
              const cover =
                project.media.find((m) => m.slot === 'c2') ??
                project.media.find((m) => m.slot === 'c1a') ??
                project.media[0]

              return (
                <article
                  key={project.id}
                  className="proj-card"
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                  }}
                >
                  <div>
                    {cover && (
                      <MediaRenderer
                        asset={cover.asset}
                        alt={cover.asset.altText || project.title}
                        width={960}
                        height={600}
                        style={{
                          width: '100%',
                          height: 220,
                          objectFit: 'cover',
                          display: 'block',
                        }}
                      />
                    )}
                    <div style={{ padding: 24 }}>
                      <div
                        style={{
                          fontSize: 11,
                          fontWeight: 600,
                          letterSpacing: '0.12em',
                          textTransform: 'uppercase',
                          color: 'rgba(255,255,255,0.48)',
                          marginBottom: 8,
                        }}
                      >
                        {formatProjectCardNumber(index)} · {project.category}
                      </div>
                      <h2 className="display" style={{ fontSize: '1.6rem', marginBottom: 10 }}>
                        {project.title}
                      </h2>
                      <p
                        style={{ color: 'rgba(255,255,255,0.62)', fontSize: 14, lineHeight: 1.65 }}
                      >
                        {project.summary}
                      </p>
                    </div>
                  </div>
                  <div style={{ padding: '0 24px 24px' }}>
                    <Link
                      href={`/projects/${project.slug}`}
                      className="btn-secondary"
                      style={{ fontSize: 13, padding: '9px 20px' }}
                    >
                      View Case Study →
                    </Link>
                  </div>
                </article>
              )
            })}
          </div>
        )}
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
