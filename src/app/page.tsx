import type { Metadata } from 'next'
import Hero from '@/sections/Hero'
import ProductsCollage from '@/sections/ProductsCollage'
import ProcessTimeline from '@/sections/ProcessTimeline'
import Marquee from '@/sections/Marquee'
import About from '@/sections/About'
import Services from '@/sections/Services'
import Projects from '@/sections/Projects'
import Pricing from '@/sections/Pricing'
import Team from '@/sections/Team'
import Testimonials from '@/sections/Testimonials'
import Contact from '@/sections/Contact'
import Footer from '@/components/public/Footer'
import { getPublicHomeData, getPublicSiteSettings } from '@/lib/services/public-content'
import { createContactFormToken } from '@/lib/leads/form-token'
import { isDatabaseConfigured } from '@/db'

export const dynamic = 'force-dynamic'

export async function generateMetadata(): Promise<Metadata> {
  const defaultOgImage = {
    url: '/brand/generated/og-image.png',
    width: 1200,
    height: 630,
    alt: 'Stim Solutions — Build. Scale. Grow.',
  }

  if (!isDatabaseConfigured()) {
    return {
      title: 'Stim Solutions — Build. Scale. Grow.',
      description:
        'Stim Solutions — Build. Scale. Grow. A tech-creative agency building bold digital experiences.',
      alternates: { canonical: '/' },
      openGraph: {
        title: 'Stim Solutions — Build. Scale. Grow.',
        description:
          'Stim Solutions — Build. Scale. Grow. A tech-creative agency building bold digital experiences.',
        type: 'website',
        images: [defaultOgImage],
      },
    }
  }
  try {
    const settings = await getPublicSiteSettings()
    return {
      title: settings.seoTitle,
      description: settings.seoDescription,
      alternates: { canonical: '/' },
      openGraph: {
        title: settings.seoTitle,
        description: settings.seoDescription,
        type: 'website',
        images: settings.ogImageUrl ? [{ url: settings.ogImageUrl }] : [defaultOgImage],
      },
    }
  } catch {
    return {
      title: 'Stim Solutions — Build. Scale. Grow.',
      description:
        'Stim Solutions — Build. Scale. Grow. A tech-creative agency building bold digital experiences.',
      alternates: { canonical: '/' },
      openGraph: {
        title: 'Stim Solutions — Build. Scale. Grow.',
        description:
          'Stim Solutions — Build. Scale. Grow. A tech-creative agency building bold digital experiences.',
        type: 'website',
        images: [defaultOgImage],
      },
    }
  }
}

export default async function HomePage({
  searchParams,
}: {
  searchParams?: Promise<{ previewProjects?: string }>
} = {}) {
  const data = await getPublicHomeData()

  let projectItems = data.projects
  if (process.env.NODE_ENV === 'development' && searchParams) {
    const resolvedSearch = await searchParams
    if (resolvedSearch?.previewProjects === '1') {
      const { resolveDevPreviewProjects } = await import('@/lib/projects/dev-preview')
      const preview = resolveDevPreviewProjects(
        resolvedSearch.previewProjects,
        process.env.NODE_ENV
      )
      if (preview) {
        projectItems = preview
      }
    }
  }

  const visibleSections = {
    about: true,
    services: data.services.length > 0,
    projects: projectItems.length > 0,
    pricing: data.pricingPlans.length > 0,
    team: data.teamMembers.length > 0,
    testimonials: data.testimonials.length > 0,
    contact: true,
  }

  const siteUrl = (
    process.env.NEXT_PUBLIC_SITE_URL?.trim() ||
    (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : 'http://localhost:3000')
  ).replace(/\/$/, '')

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: data.settings.companyName,
    slogan: data.settings.tagline,
    description: data.settings.seoDescription,
    url: siteUrl,
    logo: `${siteUrl}/brand/generated/logo-full.png`,
    email: data.settings.contactEmail,
  }

  return (
    <div style={{ background: 'var(--black)', overflowX: 'clip' }}>
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c'),
        }}
      />
      <main id="main-content">
        <Hero
          companyName={data.settings.companyName}
          eyebrow={data.settings.heroEyebrow}
          headline={data.settings.heroHeadline}
          subheadline={data.settings.heroSubheadline}
          stats={data.heroStats}
          visibleSections={visibleSections}
        />
        <Marquee items={data.settings.marqueeItems} />
        <About
          eyebrow={data.settings.aboutEyebrow}
          title={data.settings.aboutTitle}
          text={data.settings.aboutText}
          decorativeImages={data.settings.decorativeImages}
        />
        <Services items={data.services} />
        <ProductsCollage
          title={data.settings.productsTitle}
          subtitle={data.settings.productsSubtitle}
          ctaLabel={data.settings.productsCtaLabel}
          ctaHref={data.settings.productsCtaHref}
          items={data.productsCollage}
        />
        <ProcessTimeline
          title={data.settings.processTitle}
          subtitle={data.settings.processSubtitle}
          steps={data.processSteps}
        />
        <Projects items={projectItems} />
        <Pricing plans={data.pricingPlans} />
        <Team members={data.teamMembers} />
        <Testimonials items={data.testimonials} />
        <Contact formToken={createContactFormToken()} />
      </main>
      <Footer
        companyName={data.settings.companyName}
        footerTagline={data.settings.footerTagline}
        contactEmail={data.settings.contactEmail}
        contactWebsite={data.settings.contactWebsite}
        contactHours={data.settings.contactHours}
        socialLinks={data.settings.socialLinks}
        footerLinks={data.settings.footerLinks}
        services={data.services}
        visibleSections={visibleSections}
      />
    </div>
  )
}
