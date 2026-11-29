import { z } from 'zod'

export const statusSchema = z.enum(['draft', 'published'])

export const slugSchema = z
  .string()
  .trim()
  .min(2, 'Slug must be at least 2 characters.')
  .max(100)
  .regex(
    /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
    'Slug may only contain lowercase letters, numbers, and hyphens.'
  )

export const optionalHttpsUrlSchema = z
  .string()
  .trim()
  .refine(
    (val) =>
      val === '' ||
      val.startsWith('https://') ||
      val.startsWith('http://') ||
      (val.startsWith('/') && !val.startsWith('//')),
    'Must be a valid http(s) URL or relative path.'
  )

export const serviceInputSchema = z.object({
  id: z.string().uuid().optional(),
  slug: slugSchema,
  numberLabel: z.string().trim().min(1).max(16),
  name: z.string().trim().min(2).max(120),
  description: z.string().trim().min(5).max(2000),
  status: statusSchema,
})

export const pricingPlanInputSchema = z.object({
  id: z.string().uuid().optional(),
  slug: slugSchema,
  name: z.string().trim().min(2).max(80),
  price: z.string().trim().min(1).max(40),
  billingPeriod: z.string().trim().min(1).max(40),
  description: z.string().trim().min(5).max(500),
  featured: z.boolean(),
  ctaLabel: z.string().trim().min(1).max(40),
  status: statusSchema,
  features: z.array(z.string().trim().min(1).max(160)).max(20),
})

export const teamMemberInputSchema = z.object({
  id: z.string().uuid().optional(),
  slug: slugSchema,
  name: z.string().trim().min(2).max(80),
  role: z.string().trim().min(2).max(80),
  icon: z.string().trim().min(1).max(16),
  bio: z.string().trim().min(5).max(500),
  avatarMediaId: z.string().uuid().nullable().optional(),
  status: statusSchema,
})

export const testimonialInputSchema = z.object({
  id: z.string().uuid().optional(),
  slug: slugSchema,
  authorName: z.string().trim().min(2).max(80),
  authorRole: z.string().trim().min(2).max(80),
  company: z.string().trim().max(80).default(''),
  quote: z.string().trim().min(10).max(1200),
  avatarMediaId: z.string().uuid().nullable().optional(),
  status: statusSchema,
})

export const heroStatInputSchema = z.object({
  id: z.string().uuid().optional(),
  slug: slugSchema,
  value: z.string().trim().min(1).max(24),
  label: z.string().trim().min(2).max(80),
  status: statusSchema,
})

export const projectMediaAttachmentSchema = z.object({
  slot: z.enum(['c1a', 'c1b', 'c2', 'gallery']),
  mediaId: z.string().uuid().nullable().optional(),
  fallbackUrl: optionalHttpsUrlSchema.nullable().optional(),
  altText: z.string().trim().max(240).default(''),
})

export const projectInputSchema = z.object({
  id: z.string().uuid().optional(),
  slug: slugSchema,
  numberLabel: z.string().trim().min(1).max(16),
  category: z.string().trim().min(2).max(80),
  title: z.string().trim().min(2).max(120),
  summary: z.string().trim().min(5).max(600),
  description: z.string().trim().max(8000).default(''),
  clientName: z.string().trim().max(120).nullable().optional(),
  projectUrl: optionalHttpsUrlSchema.nullable().optional(),
  deliverables: z.array(z.string().trim().min(1).max(80)).max(20),
  featured: z.boolean(),
  status: statusSchema,
  mediaAttachments: z.array(projectMediaAttachmentSchema).max(20),
})

export const siteSettingsInputSchema = z.object({
  companyName: z.string().trim().min(2).max(100),
  tagline: z.string().trim().min(2).max(160),
  heroEyebrow: z.string().trim().min(2).max(80),
  heroHeadline: z.string().trim().min(2).max(160),
  heroSubheadline: z.string().trim().min(5).max(600),
  aboutEyebrow: z.string().trim().min(2).max(80),
  aboutTitle: z.string().trim().min(2).max(80),
  aboutText: z.string().trim().min(10).max(3000),
  contactEmail: z.string().trim().email(),
  contactWebsite: z.string().trim().min(3).max(120),
  contactHours: z.string().trim().min(2).max(80),
  footerTagline: z.string().trim().min(5).max(400),
  socialLinks: z.object({
    x: optionalHttpsUrlSchema.optional(),
    linkedin: optionalHttpsUrlSchema.optional(),
    behance: optionalHttpsUrlSchema.optional(),
    github: optionalHttpsUrlSchema.optional(),
  }),
  footerLinks: z.array(
    z.object({
      label: z.string().trim().min(1).max(60),
      href: optionalHttpsUrlSchema,
    })
  ),
  marqueeMedia: z.array(
    z.object({
      id: z.string().trim().min(1).max(64),
      row: z.union([z.literal(1), z.literal(2)]),
      mediaId: z.string().uuid().nullable().optional(),
      fallbackUrl: optionalHttpsUrlSchema.nullable().optional(),
      alt: z.string().trim().max(240).optional(),
    })
  ),
  decorativeImages: z.object({
    moon: z
      .object({
        mediaId: z.string().uuid().nullable().optional(),
        fallbackUrl: optionalHttpsUrlSchema,
        alt: z.string().trim().max(240).optional(),
      })
      .optional(),
    p59: z
      .object({
        mediaId: z.string().uuid().nullable().optional(),
        fallbackUrl: optionalHttpsUrlSchema,
        alt: z.string().trim().max(240).optional(),
      })
      .optional(),
    lego: z
      .object({
        mediaId: z.string().uuid().nullable().optional(),
        fallbackUrl: optionalHttpsUrlSchema,
        alt: z.string().trim().max(240).optional(),
      })
      .optional(),
    grp: z
      .object({
        mediaId: z.string().uuid().nullable().optional(),
        fallbackUrl: optionalHttpsUrlSchema,
        alt: z.string().trim().max(240).optional(),
      })
      .optional(),
  }),
  seoTitle: z.string().trim().min(2).max(120),
  seoDescription: z.string().trim().min(10).max(320),
  ogImageMediaId: z.string().uuid().nullable().optional(),
})

export const inviteUserSchema = z.object({
  email: z.string().trim().email('Please enter a valid email address.'),
  role: z.enum(['admin', 'editor']),
})
