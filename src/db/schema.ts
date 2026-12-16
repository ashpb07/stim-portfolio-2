import { sql } from 'drizzle-orm'
import {
  boolean,
  check,
  doublePrecision,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  unique,
  uuid,
} from 'drizzle-orm/pg-core'

export type ContentStatus = 'draft' | 'published'
export type UserRole = 'admin' | 'editor'
export type MediaResourceType = 'image' | 'video' | 'raw'
export type ProjectMediaSlot = 'c1a' | 'c1b' | 'c2' | 'gallery'
export type LeadStatus = 'new' | 'contacted' | 'qualified' | 'closed' | 'spam'
export type EmailKind = 'lead_admin' | 'lead_confirmation' | 'password_reset' | 'invitation'
export type EmailDeliveryStatus = 'pending' | 'sent' | 'failed' | 'skipped'
export const PROCESS_STEP_ICONS = [
  'compass',
  'layers',
  'palette',
  'code',
  'shield-check',
  'rocket',
  'sparkles',
  'zap',
] as const
export type ProcessStepIcon = (typeof PROCESS_STEP_ICONS)[number]

export const TOGGLEABLE_SECTION_IDS = ['projects'] as const
export type ToggleableSectionId = (typeof TOGGLEABLE_SECTION_IDS)[number]
export type SectionVisibilityConfig = Partial<Record<ToggleableSectionId, boolean>>

export interface SocialLinks {
  x?: string
  linkedin?: string
  behance?: string
  github?: string
}

export interface FooterLinkItem {
  label: string
  href: string
}

export interface MarqueeMediaItem {
  id: string
  row: 1 | 2
  mediaId?: string | null
  fallbackUrl?: string | null
  alt?: string
}

export interface DecorativeImageEntry {
  mediaId?: string | null
  fallbackUrl: string
  alt?: string
}

export interface DecorativeImagesConfig {
  moon?: DecorativeImageEntry
  p59?: DecorativeImageEntry
  lego?: DecorativeImageEntry
  grp?: DecorativeImageEntry
}

// ── Better Auth Tables ──────────────────────────────────────────────────────

export const user = pgTable(
  'user',
  {
    id: text('id').primaryKey(),
    name: text('name').notNull(),
    email: text('email').notNull().unique(),
    emailVerified: boolean('email_verified').notNull().default(false),
    image: text('image'),
    role: text('role').$type<UserRole>().notNull().default('editor'),
    banned: boolean('banned').notNull().default(false),
    banReason: text('ban_reason'),
    banExpires: timestamp('ban_expires', { withTimezone: true }),
    disabled: boolean('disabled').notNull().default(false),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    check('user_role_check', sql`${t.role} IN ('admin', 'editor')`),
    index('user_role_idx').on(t.role),
    index('user_disabled_idx').on(t.disabled),
  ]
)

export const session = pgTable(
  'session',
  {
    id: text('id').primaryKey(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    token: text('token').notNull().unique(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
    ipAddress: text('ip_address'),
    userAgent: text('user_agent'),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    impersonatedBy: text('impersonated_by'),
  },
  (t) => [
    index('session_user_id_idx').on(t.userId),
    index('session_expires_at_idx').on(t.expiresAt),
  ]
)

export const account = pgTable(
  'account',
  {
    id: text('id').primaryKey(),
    accountId: text('account_id').notNull(),
    providerId: text('provider_id').notNull(),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    accessToken: text('access_token'),
    refreshToken: text('refresh_token'),
    idToken: text('id_token'),
    accessTokenExpiresAt: timestamp('access_token_expires_at', { withTimezone: true }),
    refreshTokenExpiresAt: timestamp('refresh_token_expires_at', { withTimezone: true }),
    scope: text('scope'),
    password: text('password'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('account_user_id_idx').on(t.userId)]
)

export const verification = pgTable(
  'verification',
  {
    id: text('id').primaryKey(),
    identifier: text('identifier').notNull(),
    value: text('value').notNull(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('verification_identifier_idx').on(t.identifier)]
)

// ── Media Library ───────────────────────────────────────────────────────────

export const media = pgTable(
  'media',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    publicId: text('public_id').notNull().unique(),
    url: text('url').notNull(),
    secureUrl: text('secure_url').notNull(),
    resourceType: text('resource_type').$type<MediaResourceType>().notNull(),
    format: text('format').notNull(),
    bytes: integer('bytes').notNull(),
    width: integer('width'),
    height: integer('height'),
    duration: doublePrecision('duration'),
    posterUrl: text('poster_url'),
    altText: text('alt_text').notNull().default(''),
    caption: text('caption'),
    captionsUrl: text('captions_url'),
    folder: text('folder').notNull().default('stim-portfolio'),
    uploadedById: text('uploaded_by_id').references(() => user.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    check('media_resource_type_check', sql`${t.resourceType} IN ('image', 'video', 'raw')`),
    check('media_bytes_non_negative', sql`${t.bytes} >= 0`),
    index('media_resource_type_idx').on(t.resourceType),
    index('media_uploaded_by_idx').on(t.uploadedById),
    index('media_created_at_idx').on(t.createdAt),
  ]
)

// ── Content Tables ──────────────────────────────────────────────────────────

export const projects = pgTable(
  'projects',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    slug: text('slug').notNull().unique(),
    numberLabel: text('number_label').notNull(),
    category: text('category').notNull(),
    title: text('title').notNull(),
    summary: text('summary').notNull(),
    description: text('description').notNull().default(''),
    clientName: text('client_name'),
    projectUrl: text('project_url'),
    deliverables: jsonb('deliverables').$type<string[]>().notNull().default([]),
    featured: boolean('featured').notNull().default(true),
    status: text('status').$type<ContentStatus>().notNull().default('draft'),
    sortOrder: integer('sort_order').notNull().default(0),
    publishedAt: timestamp('published_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    check('projects_status_check', sql`${t.status} IN ('draft', 'published')`),
    check('projects_sort_order_check', sql`${t.sortOrder} >= 0`),
    index('projects_status_sort_idx').on(t.status, t.sortOrder),
  ]
)

export const projectMedia = pgTable(
  'project_media',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    projectId: uuid('project_id')
      .notNull()
      .references(() => projects.id, { onDelete: 'cascade' }),
    mediaId: uuid('media_id').references(() => media.id, { onDelete: 'set null' }),
    fallbackUrl: text('fallback_url'),
    slot: text('slot').$type<ProjectMediaSlot>().notNull().default('gallery'),
    altText: text('alt_text').notNull().default(''),
    sortOrder: integer('sort_order').notNull().default(0),
    showInProductsCollage: boolean('show_in_products_collage').notNull().default(false),
    productsSortOrder: integer('products_sort_order').notNull().default(0),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    check('project_media_slot_check', sql`${t.slot} IN ('c1a', 'c1b', 'c2', 'gallery')`),
    check(
      'project_media_source_check',
      sql`${t.mediaId} IS NOT NULL OR ${t.fallbackUrl} IS NOT NULL`
    ),
    check('project_media_products_sort_order_check', sql`${t.productsSortOrder} >= 0`),
    index('project_media_project_idx').on(t.projectId, t.sortOrder),
    index('project_media_media_idx').on(t.mediaId),
    index('project_media_products_collage_idx').on(t.showInProductsCollage, t.productsSortOrder),
  ]
)

export const services = pgTable(
  'services',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    slug: text('slug').notNull().unique(),
    numberLabel: text('number_label').notNull(),
    name: text('name').notNull(),
    description: text('description').notNull(),
    tags: text('tags')
      .array()
      .notNull()
      .default(sql`'{}'::text[]`),
    status: text('status').$type<ContentStatus>().notNull().default('draft'),
    sortOrder: integer('sort_order').notNull().default(0),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    check('services_status_check', sql`${t.status} IN ('draft', 'published')`),
    check('services_sort_order_check', sql`${t.sortOrder} >= 0`),
    check('services_tags_count_check', sql`cardinality(${t.tags}) <= 8`),
    index('services_status_sort_idx').on(t.status, t.sortOrder),
  ]
)

export const serviceMedia = pgTable(
  'service_media',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    serviceId: uuid('service_id')
      .notNull()
      .references(() => services.id, { onDelete: 'cascade' }),
    mediaId: uuid('media_id')
      .notNull()
      .references(() => media.id, { onDelete: 'cascade' }),
    altText: text('alt_text').notNull().default(''),
    sortOrder: integer('sort_order').notNull().default(0),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    unique('service_media_service_media_unique').on(t.serviceId, t.mediaId),
    check('service_media_sort_order_check', sql`${t.sortOrder} >= 0`),
    index('service_media_service_idx').on(t.serviceId, t.sortOrder),
    index('service_media_media_idx').on(t.mediaId),
  ]
)

export const processSteps = pgTable(
  'process_steps',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    title: text('title').notNull(),
    phaseLabel: text('phase_label').notNull(),
    weekStart: integer('week_start').notNull(),
    weekEnd: integer('week_end').notNull(),
    icon: text('icon').$type<ProcessStepIcon>().notNull(),
    sortOrder: integer('sort_order').notNull().default(0),
    status: text('status').$type<ContentStatus>().notNull().default('draft'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    check('process_steps_status_check', sql`${t.status} IN ('draft', 'published')`),
    check('process_steps_sort_order_check', sql`${t.sortOrder} >= 0`),
    check('process_steps_week_start_check', sql`${t.weekStart} >= 1`),
    check('process_steps_week_end_check', sql`${t.weekEnd} <= 12`),
    check('process_steps_week_range_check', sql`${t.weekStart} <= ${t.weekEnd}`),
    index('process_steps_status_sort_idx').on(t.status, t.sortOrder),
  ]
)

export const pricingPlans = pgTable(
  'pricing_plans',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    slug: text('slug').notNull().unique(),
    name: text('name').notNull(),
    price: text('price').notNull(),
    billingPeriod: text('billing_period').notNull(),
    captionText: text('caption_text'),
    priceAmount: doublePrecision('price_amount'),
    altPriceText: text('alt_price_text'),
    altPeriodText: text('alt_period_text'),
    altCaptionText: text('alt_caption_text'),
    altPriceAmount: doublePrecision('alt_price_amount'),
    description: text('description').notNull(),
    featured: boolean('featured').notNull().default(false),
    ctaLabel: text('cta_label').notNull().default('Get Started'),
    status: text('status').$type<ContentStatus>().notNull().default('draft'),
    sortOrder: integer('sort_order').notNull().default(0),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    check('pricing_plans_status_check', sql`${t.status} IN ('draft', 'published')`),
    check('pricing_plans_sort_order_check', sql`${t.sortOrder} >= 0`),
    check(
      'pricing_plans_price_amount_check',
      sql`${t.priceAmount} IS NULL OR ${t.priceAmount} >= 0`
    ),
    check(
      'pricing_plans_alt_price_amount_check',
      sql`${t.altPriceAmount} IS NULL OR ${t.altPriceAmount} >= 0`
    ),
    index('pricing_plans_status_sort_idx').on(t.status, t.sortOrder),
  ]
)

export const pricingFeatures = pgTable(
  'pricing_features',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    planId: uuid('plan_id')
      .notNull()
      .references(() => pricingPlans.id, { onDelete: 'cascade' }),
    label: text('label').notNull(),
    sortOrder: integer('sort_order').notNull().default(0),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    check('pricing_features_sort_order_check', sql`${t.sortOrder} >= 0`),
    index('pricing_features_plan_idx').on(t.planId, t.sortOrder),
  ]
)

export const teamMembers = pgTable(
  'team_members',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    slug: text('slug').notNull().unique(),
    name: text('name').notNull(),
    role: text('role').notNull(),
    icon: text('icon').notNull().default('✨'),
    bio: text('bio').notNull(),
    avatarMediaId: uuid('avatar_media_id').references(() => media.id, { onDelete: 'set null' }),
    status: text('status').$type<ContentStatus>().notNull().default('draft'),
    sortOrder: integer('sort_order').notNull().default(0),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    check('team_members_status_check', sql`${t.status} IN ('draft', 'published')`),
    check('team_members_sort_order_check', sql`${t.sortOrder} >= 0`),
    index('team_members_status_sort_idx').on(t.status, t.sortOrder),
    index('team_members_avatar_idx').on(t.avatarMediaId),
  ]
)

export const testimonials = pgTable(
  'testimonials',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    slug: text('slug').notNull().unique(),
    authorName: text('author_name').notNull(),
    authorRole: text('author_role').notNull(),
    company: text('company').notNull().default(''),
    quote: text('quote').notNull(),
    avatarMediaId: uuid('avatar_media_id').references(() => media.id, { onDelete: 'set null' }),
    status: text('status').$type<ContentStatus>().notNull().default('draft'),
    sortOrder: integer('sort_order').notNull().default(0),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    check('testimonials_status_check', sql`${t.status} IN ('draft', 'published')`),
    check('testimonials_sort_order_check', sql`${t.sortOrder} >= 0`),
    index('testimonials_status_sort_idx').on(t.status, t.sortOrder),
    index('testimonials_avatar_idx').on(t.avatarMediaId),
  ]
)

export const heroStats = pgTable(
  'hero_stats',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    slug: text('slug').notNull().unique(),
    value: text('value').notNull(),
    label: text('label').notNull(),
    status: text('status').$type<ContentStatus>().notNull().default('draft'),
    sortOrder: integer('sort_order').notNull().default(0),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    check('hero_stats_status_check', sql`${t.status} IN ('draft', 'published')`),
    check('hero_stats_sort_order_check', sql`${t.sortOrder} >= 0`),
    index('hero_stats_status_sort_idx').on(t.status, t.sortOrder),
  ]
)

// ── Site Settings Singleton ─────────────────────────────────────────────────

export const siteSettings = pgTable(
  'site_settings',
  {
    id: integer('id').primaryKey().default(1),
    companyName: text('company_name').notNull(),
    tagline: text('tagline').notNull(),
    heroEyebrow: text('hero_eyebrow').notNull(),
    heroHeadline: text('hero_headline').notNull(),
    heroSubheadline: text('hero_subheadline').notNull(),
    processTitle: text('process_title').notNull().default('How the work gets done'),
    processSubtitle: text('process_subtitle').notNull().default(''),
    productsTitle: text('products_title').notNull().default('Products we offer'),
    productsSubtitle: text('products_subtitle').notNull().default(''),
    productsCtaLabel: text('products_cta_label').notNull().default('Start a Project'),
    productsCtaHref: text('products_cta_href').notNull().default('#contact'),
    pricingOptionPrimaryLabel: text('pricing_option_primary_label'),
    pricingOptionAltLabel: text('pricing_option_alt_label'),
    aboutEyebrow: text('about_eyebrow').notNull(),
    aboutTitle: text('about_title').notNull(),
    aboutText: text('about_text').notNull(),
    contactEmail: text('contact_email').notNull(),
    contactWebsite: text('contact_website').notNull(),
    contactHours: text('contact_hours').notNull(),
    footerTagline: text('footer_tagline').notNull(),
    socialLinks: jsonb('social_links').$type<SocialLinks>().notNull().default({}),
    footerLinks: jsonb('footer_links').$type<FooterLinkItem[]>().notNull().default([]),
    marqueeMedia: jsonb('marquee_media').$type<MarqueeMediaItem[]>().notNull().default([]),
    decorativeImages: jsonb('decorative_images')
      .$type<DecorativeImagesConfig>()
      .notNull()
      .default({}),
    sectionVisibility: jsonb('section_visibility')
      .$type<SectionVisibilityConfig>()
      .notNull()
      .default({}),
    seoTitle: text('seo_title').notNull(),
    seoDescription: text('seo_description').notNull(),
    ogImageMediaId: uuid('og_image_media_id').references(() => media.id, { onDelete: 'set null' }),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    check('site_settings_singleton_check', sql`${t.id} = 1`),
    check('site_settings_products_cta_href_check', sql`${t.productsCtaHref} ~ '^(#|/|https://)'`),
  ]
)

// ── Invitations ─────────────────────────────────────────────────────────────

export const invitations = pgTable(
  'invitations',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    email: text('email').notNull(),
    role: text('role').$type<UserRole>().notNull().default('editor'),
    tokenHash: text('token_hash').notNull().unique(),
    invitedById: text('invited_by_id').references(() => user.id, { onDelete: 'set null' }),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    acceptedAt: timestamp('accepted_at', { withTimezone: true }),
    revokedAt: timestamp('revoked_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    check('invitations_role_check', sql`${t.role} IN ('admin', 'editor')`),
    index('invitations_email_idx').on(t.email),
    index('invitations_expires_at_idx').on(t.expiresAt),
  ]
)

// ── Leads & Notes ───────────────────────────────────────────────────────────

export const leads = pgTable(
  'leads',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    name: text('name').notNull(),
    email: text('email').notNull(),
    company: text('company'),
    projectType: text('project_type').notNull().default(''),
    message: text('message').notNull(),
    status: text('status').$type<LeadStatus>().notNull().default('new'),
    ipHash: text('ip_hash'),
    userAgent: text('user_agent'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    check(
      'leads_status_check',
      sql`${t.status} IN ('new', 'contacted', 'qualified', 'closed', 'spam')`
    ),
    index('leads_status_idx').on(t.status),
    index('leads_created_at_idx').on(t.createdAt),
    index('leads_email_idx').on(t.email),
  ]
)

export const leadNotes = pgTable(
  'lead_notes',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    leadId: uuid('lead_id')
      .notNull()
      .references(() => leads.id, { onDelete: 'cascade' }),
    authorId: text('author_id').references(() => user.id, { onDelete: 'set null' }),
    body: text('body').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('lead_notes_lead_id_idx').on(t.leadId)]
)

// ── Rate Limits ─────────────────────────────────────────────────────────────

export const rateLimits = pgTable(
  'rate_limits',
  {
    key: text('key').primaryKey(),
    count: integer('count').notNull().default(0),
    windowStart: timestamp('window_start', { withTimezone: true }).notNull().defaultNow(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    check('rate_limits_count_check', sql`${t.count} >= 0`),
    index('rate_limits_expires_at_idx').on(t.expiresAt),
  ]
)

// ── Email Deliveries ────────────────────────────────────────────────────────

export const emailDeliveries = pgTable(
  'email_deliveries',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    kind: text('kind').$type<EmailKind>().notNull(),
    recipientEmail: text('recipient_email').notNull(),
    subject: text('subject').notNull(),
    leadId: uuid('lead_id').references(() => leads.id, { onDelete: 'set null' }),
    status: text('status').$type<EmailDeliveryStatus>().notNull().default('pending'),
    providerMessageId: text('provider_message_id'),
    errorMessage: text('error_message'),
    attempts: integer('attempts').notNull().default(1),
    lastAttemptAt: timestamp('last_attempt_at', { withTimezone: true }).notNull().defaultNow(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    check(
      'email_deliveries_kind_check',
      sql`${t.kind} IN ('lead_admin', 'lead_confirmation', 'password_reset', 'invitation')`
    ),
    check(
      'email_deliveries_status_check',
      sql`${t.status} IN ('pending', 'sent', 'failed', 'skipped')`
    ),
    check('email_deliveries_attempts_check', sql`${t.attempts} >= 1`),
    index('email_deliveries_lead_id_idx').on(t.leadId),
    index('email_deliveries_status_idx').on(t.status),
    index('email_deliveries_kind_idx').on(t.kind),
  ]
)

// ── Audit Logs ──────────────────────────────────────────────────────────────

export const auditLogs = pgTable(
  'audit_logs',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    actorId: text('actor_id').references(() => user.id, { onDelete: 'set null' }),
    actorEmail: text('actor_email'),
    action: text('action').notNull(),
    entityType: text('entity_type').notNull(),
    entityId: text('entity_id'),
    details: jsonb('details').$type<Record<string, unknown>>().notNull().default({}),
    ipAddress: text('ip_address'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index('audit_logs_actor_idx').on(t.actorId),
    index('audit_logs_entity_idx').on(t.entityType, t.entityId),
    index('audit_logs_action_idx').on(t.action),
    index('audit_logs_created_at_idx').on(t.createdAt),
  ]
)
