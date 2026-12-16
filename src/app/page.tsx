import type { Metadata } from 'next'
import type { ReactNode } from 'react'
import Navbar from '@/components/public/Navbar'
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
import { HOME_SECTION_SEQUENCE, type HomeSectionKey } from '@/lib/navigation/site-nav'
import { getPublicHomeData, getPublicSiteSettings } from '@/lib/services/public-content'
import { createContactFormToken } from '@/lib/leads/form-token'
import { isSectionVisible } from '@/lib/sections/visibility'
import { resolveSiteUrl } from '@/lib/seo/indexing'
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

  const projectsSectionEnabled = isSectionVisible(data.settings.sectionVisibility, 'projects')

  let projectItems = projectsSectionEnabled ? data.projects : []
  if (projectsSectionEnabled && process.env.NODE_ENV === 'development' && searchParams) {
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
    process: data.processSteps.length > 0,
    services: data.services.length > 0,
    products: data.productsCollage.length > 0,
    projects: projectsSectionEnabled && projectItems.length > 0,
    pricing: data.pricingPlans.length > 0,
    team: data.teamMembers.length > 0,
    testimonials: data.testimonials.length > 0,
    contact: true,
  }

  const siteUrl = resolveSiteUrl()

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

  const contactToken = createContactFormToken()
  const sectionRenderers: Record<HomeSectionKey, ReactNode> = {
    about: (
      <About
        key="about"
        eyebrow={data.settings.aboutEyebrow}
        title={data.settings.aboutTitle}
        text={data.settings.aboutText}
        decorativeImages={data.settings.decorativeImages}
      />
    ),
    process: (
      <ProcessTimeline
        key="process"
        title={data.settings.processTitle}
        subtitle={data.settings.processSubtitle}
        steps={data.processSteps}
      />
    ),
    services: <Services key="services" items={data.services} />,
    products: (
      <ProductsCollage
        key="products"
        title={data.settings.productsTitle}
        subtitle={data.settings.productsSubtitle}
        items={data.productsCollage}
        linkToProjects={projectsSectionEnabled}
      />
    ),
    projects: projectsSectionEnabled ? <Projects key="projects" items={projectItems} /> : null,
    pricing: (
      <Pricing
        key="pricing"
        plans={data.pricingPlans}
        primaryOptionLabel={data.settings.pricingOptionPrimaryLabel}
        altOptionLabel={data.settings.pricingOptionAltLabel}
      />
    ),
    team: <Team key="team" members={data.teamMembers} />,
    testimonials: <Testimonials key="testimonials" items={data.testimonials} />,
    contact: (
      <Contact key="contact" formToken={contactToken} contactEmail={data.settings.contactEmail} />
    ),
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
      <Navbar
        companyName={data.settings.companyName}
        tagline={data.settings.tagline}
        contactEmail={data.settings.contactEmail}
        socialLinks={data.settings.socialLinks}
        visibleSections={visibleSections}
        serviceTitles={data.services.map((s) => s.name)}
        initialTheme="dark"
      />
      <main id="main-content">
        <Hero
          eyebrow={data.settings.heroEyebrow}
          headline={data.settings.heroHeadline}
          stats={data.heroStats}
        />
        <Marquee items={data.settings.marqueeItems} />
        {HOME_SECTION_SEQUENCE.map((item) => sectionRenderers[item.key])}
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
