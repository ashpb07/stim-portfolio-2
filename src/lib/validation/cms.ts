import { z } from 'zod'
import { PROCESS_STEP_ICONS } from '@/db/schema'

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

export const serviceTagSchema = z
  .string()
  .trim()
  .min(1, 'Tags cannot be empty.')
  .max(40, 'Each tag must be at most 40 characters.')
  .refine(
    (val) => !/[<>]/.test(val) && !/[\u0000-\u001f\u007f]/.test(val),
    'Tags must be plain text without HTML brackets or control characters.'
  )

export function optionalPlainTextSchema(maxLen: number, label: string) {
  return z
    .union([z.string(), z.null(), z.undefined()])
    .transform((val) => {
      if (typeof val !== 'string') return null
      const trimmed = val.trim()
      return trimmed.length > 0 ? trimmed : null
    })
    .refine((val) => val === null || val.length <= maxLen, {
      message: `${label} must be at most ${maxLen} characters.`,
    })
    .refine(
      (val) => val === null || (!/[<>]/.test(val) && !/[\u0000-\u001f\u007f]/.test(val)),
      `${label} must be plain text without HTML brackets or control characters.`
    )
}

export const optionalPriceAmountSchema = z
  .union([z.number(), z.string(), z.null(), z.undefined()])
  .transform((val, ctx) => {
    if (val === null || val === undefined) return null
    if (typeof val === 'string') {
      const trimmed = val.trim()
      if (trimmed === '') return null
      const parsed = Number(trimmed)
      if (!Number.isFinite(parsed) || parsed < 0) {
        ctx.addIssue({
          code: 'custom',
          message: 'Numeric price amount must be a non-negative number.',
        })
        return z.NEVER
      }
      return parsed
    }
    if (!Number.isFinite(val) || val < 0) {
      ctx.addIssue({
        code: 'custom',
        message: 'Numeric price amount must be a non-negative number.',
      })
      return z.NEVER
    }
    return val
  })

export const serviceTagsSchema = z
  .array(serviceTagSchema)
  .max(8, 'A service may have at most 8 tags.')
  .superRefine((tags, ctx) => {
    const seen = new Set<string>()
    for (let i = 0; i < tags.length; i++) {
      const normalized = tags[i]!.toLowerCase()
      if (seen.has(normalized)) {
        ctx.addIssue({
          code: 'custom',
          message: `Duplicate tag "${tags[i]}" is not allowed (case-insensitive).`,
          path: [i],
        })
      }
      seen.add(normalized)
    }
  })

export const serviceMediaAttachmentSchema = z.object({
  mediaId: z.string().uuid('Select a valid image from the media library.'),
  altText: z.string().trim().max(240, 'Alt text must be at most 240 characters.').default(''),
})

export const serviceInputSchema = z.object({
  id: z.string().uuid().optional(),
  slug: slugSchema,
  numberLabel: z.string().trim().min(1).max(16),
  name: z.string().trim().min(2).max(120),
  description: z.string().trim().min(5).max(2000),
  tags: serviceTagsSchema.default([]),
  previewMedia: z
    .array(serviceMediaAttachmentSchema)
    .max(12, 'A service may have at most 12 preview images.')
    .superRefine((items, ctx) => {
      const seen = new Set<string>()
      for (let i = 0; i < items.length; i++) {
        const id = items[i]!.mediaId
        if (seen.has(id)) {
          ctx.addIssue({
            code: 'custom',
            message: 'The same preview image cannot be attached twice to one service.',
            path: [i, 'mediaId'],
          })
        }
        seen.add(id)
      }
    })
    .default([]),
  status: statusSchema,
})

export const pricingPlanInputSchema = z.object({
  id: z.string().uuid().optional(),
  slug: slugSchema,
  name: z.string().trim().min(2).max(80),
  price: z.string().trim().min(1).max(40),
  billingPeriod: z.string().trim().min(1).max(40),
  captionText: optionalPlainTextSchema(80, 'Caption').default(null),
  priceAmount: optionalPriceAmountSchema.default(null),
  altPriceText: optionalPlainTextSchema(40, 'Alternate price').default(null),
  altPeriodText: optionalPlainTextSchema(40, 'Alternate billing period').default(null),
  altCaptionText: optionalPlainTextSchema(80, 'Alternate caption').default(null),
  altPriceAmount: optionalPriceAmountSchema.default(null),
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

export const MAX_PRODUCTS_COLLAGE_IMAGES = 20

export const ctaHrefSchema = z
  .string()
  .trim()
  .min(1, 'CTA link is required.')
  .max(300, 'CTA link must be at most 300 characters.')
  .refine((val) => /^(#|\/(?!\/)|https:\/\/)/.test(val), {
    message: 'CTA link must start with #, / (single slash), or https://.',
  })

export const projectMediaAttachmentSchema = z.object({
  slot: z.enum(['c1a', 'c1b', 'c2', 'gallery']),
  mediaId: z.string().uuid().nullable().optional(),
  fallbackUrl: optionalHttpsUrlSchema.nullable().optional(),
  altText: z.string().trim().max(240).default(''),
  showInProductsCollage: z.boolean().default(false),
  productsSortOrder: z.coerce.number().int().min(0).max(999).default(0),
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

export const processStepIconSchema = z.enum(PROCESS_STEP_ICONS, {
  message: 'Select a valid step icon.',
})

export const processStepInputSchema = z
  .object({
    id: z.string().uuid().optional(),
    title: z
      .string()
      .trim()
      .min(1, 'Step title must be at least 1 character.')
      .max(80, 'Step title must be at most 80 characters.'),
    phaseLabel: z
      .string()
      .trim()
      .min(1, 'Phase label must be at least 1 character.')
      .max(24, 'Phase label must be at most 24 characters.'),
    weekStart: z.coerce
      .number()
      .int('Start week must be a whole number.')
      .min(1, 'Start week must be at least 1.')
      .max(12, 'Start week must be at most 12.'),
    weekEnd: z.coerce
      .number()
      .int('End week must be a whole number.')
      .min(1, 'End week must be at least 1.')
      .max(12, 'End week must be at most 12.'),
    icon: processStepIconSchema,
    status: statusSchema,
  })
  .refine((val) => val.weekStart <= val.weekEnd, {
    message: 'End week must be greater than or equal to start week.',
    path: ['weekEnd'],
  })

export const siteSettingsInputSchema = z.object({
  companyName: z.string().trim().min(2).max(100),
  tagline: z.string().trim().min(2).max(160),
  heroEyebrow: z.string().trim().min(2).max(80),
  heroHeadline: z.string().trim().min(2).max(160),
  heroSubheadline: z.string().trim().min(5).max(600),
  processTitle: z.string().trim().min(2).max(100),
  processSubtitle: z.string().trim().max(200).default(''),
  productsTitle: z
    .string()
    .trim()
    .min(1, 'Products heading must be at least 1 character.')
    .max(80, 'Products heading must be at most 80 characters.'),
  productsSubtitle: z
    .string()
    .trim()
    .max(200, 'Products subtitle must be at most 200 characters.')
    .default(''),
  productsCtaLabel: z
    .string()
    .trim()
    .min(1, 'Products button label must be at least 1 character.')
    .max(40, 'Products button label must be at most 40 characters.'),
  productsCtaHref: ctaHrefSchema,
  pricingOptionPrimaryLabel: optionalPlainTextSchema(40, 'Primary billing option label').default(
    null
  ),
  pricingOptionAltLabel: optionalPlainTextSchema(40, 'Alternate billing option label').default(
    null
  ),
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
