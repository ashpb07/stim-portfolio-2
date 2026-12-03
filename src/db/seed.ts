import { config } from 'dotenv'
import { neonConfig, Pool } from '@neondatabase/serverless'
import { drizzle } from 'drizzle-orm/neon-serverless'
import { count } from 'drizzle-orm'
import ws from 'ws'
import { GIFS_ROW1, GIFS_ROW2 } from '../data/gifs'
import { PLANS } from '../data/pricing'
import { PROJECTS } from '../data/projects'
import { SERVICES } from '../data/services'
import { TEAM } from '../data/team'
import { assertSafeDatabaseCliExecution } from './cli-guard'
import * as schema from './schema'

config({ path: '.env.local', override: false })

if (typeof WebSocket === 'undefined') {
  neonConfig.webSocketConstructor = ws
}

function slugify(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

export async function runSeed(databaseUrl?: string) {
  const url = databaseUrl || process.env.DATABASE_URL
  if (!url) {
    throw new Error('DATABASE_URL is required to run seed.')
  }

  const pool = new Pool({ connectionString: url })
  const db = drizzle({ client: pool, schema })

  try {
    await db.transaction(async (tx) => {
      // 1. Site settings singleton (never overwrites existing settings)
      const marqueeMedia: schema.MarqueeMediaItem[] = [
        ...GIFS_ROW1.map((urlItem, index) => ({
          id: `r1-${index + 1}`,
          row: 1 as const,
          mediaId: null,
          fallbackUrl: urlItem,
          alt: `Portfolio showcase reel ${index + 1}`,
        })),
        ...GIFS_ROW2.map((urlItem, index) => ({
          id: `r2-${index + 1}`,
          row: 2 as const,
          mediaId: null,
          fallbackUrl: urlItem,
          alt: `Portfolio showcase reel ${GIFS_ROW1.length + index + 1}`,
        })),
      ]

      const decorativeImages: schema.DecorativeImagesConfig = {
        moon: {
          mediaId: null,
          fallbackUrl:
            'https://shrug-person-78902957.figma.site/_components/v2/ebb2b8f25d8e24d5f0a5ca8af4c950de81aa2fd7/moon_icon.11395d36.png',
          alt: '',
        },
        p59: {
          mediaId: null,
          fallbackUrl:
            'https://shrug-person-78902957.figma.site/_components/v2/ebb2b8f25d8e24d5f0a5ca8af4c950de81aa2fd7/p59_1.4659672e.png',
          alt: '',
        },
        lego: {
          mediaId: null,
          fallbackUrl:
            'https://shrug-person-78902957.figma.site/_components/v2/ebb2b8f25d8e24d5f0a5ca8af4c950de81aa2fd7/lego_icon-1.703bb594.png',
          alt: '',
        },
        grp: {
          mediaId: null,
          fallbackUrl:
            'https://shrug-person-78902957.figma.site/_components/v2/ebb2b8f25d8e24d5f0a5ca8af4c950de81aa2fd7/Group_134-1.2e04f3ce.png',
          alt: '',
        },
      }

      await tx
        .insert(schema.siteSettings)
        .values({
          id: 1,
          companyName: 'Stim Solutions',
          tagline: 'Build. Scale. Grow.',
          heroEyebrow: 'Tech · Creative · Agency',
          heroHeadline: 'Where Tech\nMeets Creativity',
          heroSubheadline:
            'We craft exceptional digital experiences — pixel-perfect design, scalable engineering, and brand strategy that makes ambitious companies unforgettable.',
          processTitle: 'How the work gets done',
          processSubtitle: '',
          productsTitle: 'Products we offer',
          productsSubtitle: '',
          productsCtaLabel: 'Start a Project',
          productsCtaHref: '#contact',
          aboutEyebrow: 'About Us',
          aboutTitle: 'About Us',
          aboutText:
            'Stim Solutions is a tech-creative agency with over five years of crafting exceptional digital experiences. We focus on web design, development, branding, and AI — working with businesses that aim to stand out and present their best image. Whether you are a startup finding your voice or an enterprise scaling your digital presence, we bring the same obsessive care to every project. Let us build something incredible together.',
          contactEmail: 'hello@stimsolutions.com',
          contactWebsite: 'www.stimsolutions.com',
          contactHours: 'Mon–Fri, 9am–6pm',
          footerTagline:
            'Where tech meets creativity. Building bold digital experiences for ambitious brands worldwide.',
          socialLinks: {},
          footerLinks: [
            { label: 'Privacy Policy', href: '/privacy' },
            { label: 'Terms of Service', href: '/terms' },
          ],
          marqueeMedia,
          decorativeImages,
          seoTitle: 'Stim Solutions — Build. Scale. Grow.',
          seoDescription:
            'Stim Solutions — Build. Scale. Grow. A tech-creative agency building bold digital experiences.',
        })
        .onConflictDoNothing()

      // 2. Core services (published; tags and preview media intentionally empty)
      for (const [index, service] of SERVICES.entries()) {
        await tx
          .insert(schema.services)
          .values({
            slug: slugify(service.name),
            numberLabel: service.num,
            name: service.name,
            description: service.desc,
            tags: [],
            status: 'published',
            sortOrder: index,
          })
          .onConflictDoNothing({ target: schema.services.slug })
      }

      // 3. Unconfirmed projects -> draft
      for (const [index, project] of PROJECTS.entries()) {
        const inserted = await tx
          .insert(schema.projects)
          .values({
            slug: slugify(project.name),
            numberLabel: project.num,
            category: project.category,
            title: project.name,
            summary: project.desc,
            description: project.desc,
            deliverables: [project.category],
            featured: true,
            status: 'draft',
            sortOrder: index,
          })
          .onConflictDoNothing({ target: schema.projects.slug })
          .returning({ id: schema.projects.id })

        const created = inserted[0]
        if (created) {
          await tx.insert(schema.projectMedia).values([
            {
              projectId: created.id,
              fallbackUrl: project.imgs.c1a,
              slot: 'c1a',
              altText: `${project.name} preview 1`,
              sortOrder: 0,
              showInProductsCollage: false,
              productsSortOrder: 0,
            },
            {
              projectId: created.id,
              fallbackUrl: project.imgs.c1b,
              slot: 'c1b',
              altText: `${project.name} preview 2`,
              sortOrder: 1,
              showInProductsCollage: false,
              productsSortOrder: 0,
            },
            {
              projectId: created.id,
              fallbackUrl: project.imgs.c2,
              slot: 'c2',
              altText: `${project.name} main showcase`,
              sortOrder: 2,
              showInProductsCollage: false,
              productsSortOrder: 0,
            },
          ])
        }
      }

      // 4. Unconfirmed pricing plans -> draft
      for (const [index, plan] of PLANS.entries()) {
        const inserted = await tx
          .insert(schema.pricingPlans)
          .values({
            slug: slugify(plan.name),
            name: plan.name,
            price: plan.price,
            billingPeriod: plan.sub,
            description: plan.desc,
            featured: plan.featured,
            ctaLabel: 'Get Started',
            status: 'draft',
            sortOrder: index,
          })
          .onConflictDoNothing({ target: schema.pricingPlans.slug })
          .returning({ id: schema.pricingPlans.id })

        const created = inserted[0]
        if (created && plan.features.length > 0) {
          await tx.insert(schema.pricingFeatures).values(
            plan.features.map((label, featIndex) => ({
              planId: created.id,
              label,
              sortOrder: featIndex,
            }))
          )
        }
      }

      // 5. Unconfirmed team members -> draft
      for (const [index, member] of TEAM.entries()) {
        await tx
          .insert(schema.teamMembers)
          .values({
            slug: slugify(member.name),
            name: member.name,
            role: member.role,
            icon: member.icon,
            bio: member.bio,
            status: 'draft',
            sortOrder: index,
          })
          .onConflictDoNothing({ target: schema.teamMembers.slug })
      }

      // 6. Unconfirmed hero stats -> draft
      const defaultStats = [
        { slug: 'projects-delivered', value: '50+', label: 'Projects Delivered' },
        { slug: 'happy-clients', value: '30+', label: 'Happy Clients' },
        { slug: 'years-experience', value: '5+', label: 'Years Experience' },
      ]
      for (const [index, stat] of defaultStats.entries()) {
        await tx
          .insert(schema.heroStats)
          .values({
            slug: stat.slug,
            value: stat.value,
            label: stat.label,
            status: 'draft',
            sortOrder: index,
          })
          .onConflictDoNothing({ target: schema.heroStats.slug })
      }

      // 7. Testimonials: intentionally empty (no real testimonials exist in codebase)

      // 8. Process timeline placeholder steps -> draft (only if table is empty, never overwrites edits)
      const existingProcessSteps = await tx
        .select({ id: schema.processSteps.id })
        .from(schema.processSteps)
        .limit(1)
      if (existingProcessSteps.length === 0) {
        const draftProcessSteps: Array<{
          title: string
          phaseLabel: string
          weekStart: number
          weekEnd: number
          icon: schema.ProcessStepIcon
        }> = [
          {
            title: 'Discovery and Strategy',
            phaseLabel: 'Kick-Off',
            weekStart: 1,
            weekEnd: 2,
            icon: 'compass',
          },
          {
            title: 'Design',
            phaseLabel: 'Design',
            weekStart: 2,
            weekEnd: 4,
            icon: 'palette',
          },
          {
            title: 'Development',
            phaseLabel: 'Build',
            weekStart: 4,
            weekEnd: 6,
            icon: 'code',
          },
          {
            title: 'Testing and QA',
            phaseLabel: 'QA',
            weekStart: 6,
            weekEnd: 7,
            icon: 'shield-check',
          },
          {
            title: 'Launch and Support',
            phaseLabel: 'Launch',
            weekStart: 7,
            weekEnd: 8,
            icon: 'rocket',
          },
        ]

        await tx.insert(schema.processSteps).values(
          draftProcessSteps.map((step, index) => ({
            title: step.title,
            phaseLabel: step.phaseLabel,
            weekStart: step.weekStart,
            weekEnd: step.weekEnd,
            icon: step.icon,
            status: 'draft' as const,
            sortOrder: index,
          }))
        )
      }
    })

    const [
      settingsCount,
      servicesCount,
      serviceMediaCount,
      projectsCount,
      projectMediaCount,
      pricingCount,
      pricingFeaturesCount,
      teamCount,
      statsCount,
      testimonialsCount,
      processStepsCount,
    ] = await Promise.all([
      db.select({ value: count() }).from(schema.siteSettings),
      db.select({ value: count() }).from(schema.services),
      db.select({ value: count() }).from(schema.serviceMedia),
      db.select({ value: count() }).from(schema.projects),
      db.select({ value: count() }).from(schema.projectMedia),
      db.select({ value: count() }).from(schema.pricingPlans),
      db.select({ value: count() }).from(schema.pricingFeatures),
      db.select({ value: count() }).from(schema.teamMembers),
      db.select({ value: count() }).from(schema.heroStats),
      db.select({ value: count() }).from(schema.testimonials),
      db.select({ value: count() }).from(schema.processSteps),
    ])

    return {
      site_settings: settingsCount[0]?.value ?? 0,
      services: servicesCount[0]?.value ?? 0,
      service_media: serviceMediaCount[0]?.value ?? 0,
      projects: projectsCount[0]?.value ?? 0,
      project_media: projectMediaCount[0]?.value ?? 0,
      pricing_plans: pricingCount[0]?.value ?? 0,
      pricing_features: pricingFeaturesCount[0]?.value ?? 0,
      team_members: teamCount[0]?.value ?? 0,
      hero_stats: statsCount[0]?.value ?? 0,
      testimonials: testimonialsCount[0]?.value ?? 0,
      process_steps: processStepsCount[0]?.value ?? 0,
    }
  } finally {
    await pool.end()
  }
}

const isEntryPoint =
  typeof process !== 'undefined' &&
  Array.isArray(process.argv) &&
  process.argv[1]?.replace(/\\/g, '/').endsWith('src/db/seed.ts')

if (isEntryPoint) {
  const url = process.env.DATABASE_URL
  if (!url) {
    console.error('Seed failed: DATABASE_URL is required to run seed.')
    process.exit(1)
  }
  try {
    assertSafeDatabaseCliExecution('db:seed', url)
  } catch (error: unknown) {
    console.error('Seed blocked:', error instanceof Error ? error.message : String(error))
    process.exit(1)
  }
  runSeed(url)
    .then((counts) => {
      console.log('Seed completed. Row counts:', counts)
    })
    .catch((error: unknown) => {
      console.error('Seed failed:', error instanceof Error ? error.message : String(error))
      process.exit(1)
    })
}
