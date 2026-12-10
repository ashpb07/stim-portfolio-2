'use server'

import { revalidatePath } from 'next/cache'
import { eq, inArray, max } from 'drizzle-orm'
import {
  db,
  heroStats,
  media,
  pricingFeatures,
  pricingPlans,
  serviceMedia,
  services,
  teamMembers,
  testimonials,
  type ContentStatus,
} from '@/db'
import { swapSortOrder } from '@/lib/admin/reorder'
import { requirePermission, writeAuditLog } from '@/lib/auth/permissions'
import { CACHE_TAGS, revalidatePublicContent } from '@/lib/services/public-content'
import {
  heroStatInputSchema,
  pricingPlanInputSchema,
  serviceInputSchema,
  teamMemberInputSchema,
  testimonialInputSchema,
} from '@/lib/validation/cms'

export type ActionResult<T = undefined> = { ok: true; data?: T } | { ok: false; error: string }

function formatActionError(err: unknown): { ok: false; error: string } {
  if (err instanceof Error) {
    if (err.message.includes('unique')) {
      return { ok: false, error: 'An item with that slug already exists.' }
    }
    return { ok: false, error: err.message }
  }
  return { ok: false, error: 'Operation failed.' }
}

async function getNextSortOrder(
  table:
    | typeof services
    | typeof pricingPlans
    | typeof teamMembers
    | typeof testimonials
    | typeof heroStats
): Promise<number> {
  const rows = await db.select({ maxSort: max(table.sortOrder) }).from(table)
  const currentMax = rows[0]?.maxSort
  return typeof currentMax === 'number' ? currentMax + 1 : 0
}

// ── Services ────────────────────────────────────────────────────────────────

export async function saveServiceAction(input: unknown): Promise<ActionResult> {
  try {
    const actor = await requirePermission('content:write')
    const parsed = serviceInputSchema.safeParse(input)
    if (!parsed.success) {
      return { ok: false, error: parsed.error.issues[0]?.message ?? 'Invalid service data.' }
    }
    if (parsed.data.status === 'published') {
      await requirePermission('content:publish')
    }

    const mediaIds = parsed.data.previewMedia.map((item) => item.mediaId)
    if (mediaIds.length > 0) {
      const referencedMedia = await db
        .select({
          id: media.id,
          resourceType: media.resourceType,
          publicId: media.publicId,
        })
        .from(media)
        .where(inArray(media.id, mediaIds))

      const byId = new Map(referencedMedia.map((row) => [row.id, row]))
      for (const item of parsed.data.previewMedia) {
        const asset = byId.get(item.mediaId)
        if (!asset) {
          return { ok: false, error: 'Selected preview image was not found in the media library.' }
        }
        if (asset.resourceType !== 'image') {
          return {
            ok: false,
            error: `Service preview media only supports images; "${asset.publicId}" is a ${asset.resourceType} asset.`,
          }
        }
      }
    }

    const now = new Date()
    let targetId = parsed.data.id ?? null

    await db.transaction(async (tx) => {
      if (targetId) {
        await tx
          .update(services)
          .set({
            slug: parsed.data.slug,
            numberLabel: parsed.data.numberLabel,
            name: parsed.data.name,
            description: parsed.data.description,
            tags: parsed.data.tags,
            status: parsed.data.status,
            updatedAt: now,
          })
          .where(eq(services.id, targetId))

        await tx.delete(serviceMedia).where(eq(serviceMedia.serviceId, targetId))
      } else {
        const sortOrder = await getNextSortOrder(services)
        const inserted = await tx
          .insert(services)
          .values({
            slug: parsed.data.slug,
            numberLabel: parsed.data.numberLabel,
            name: parsed.data.name,
            description: parsed.data.description,
            tags: parsed.data.tags,
            status: parsed.data.status,
            sortOrder,
          })
          .returning({ id: services.id })
        targetId = inserted[0]?.id ?? null
      }

      if (targetId && parsed.data.previewMedia.length > 0) {
        await tx.insert(serviceMedia).values(
          parsed.data.previewMedia.map((item, index) => ({
            serviceId: targetId!,
            mediaId: item.mediaId,
            altText: item.altText,
            sortOrder: index,
          }))
        )
      }
    })

    await writeAuditLog({
      actor,
      action: parsed.data.id ? 'service.update' : 'service.create',
      entityType: 'service',
      entityId: targetId,
      details: {
        slug: parsed.data.slug,
        status: parsed.data.status,
        tagsCount: parsed.data.tags.length,
        previewMediaCount: parsed.data.previewMedia.length,
      },
    })

    revalidatePublicContent([CACHE_TAGS.SERVICES])
    revalidatePath('/admin/content')
    return { ok: true }
  } catch (err) {
    return formatActionError(err)
  }
}

export async function deleteServiceAction(id: string): Promise<ActionResult> {
  try {
    const actor = await requirePermission('content:delete')
    await db.delete(services).where(eq(services.id, id))
    await writeAuditLog({ actor, action: 'service.delete', entityType: 'service', entityId: id })
    revalidatePublicContent([CACHE_TAGS.SERVICES])
    revalidatePath('/admin/content')
    return { ok: true }
  } catch (err) {
    return formatActionError(err)
  }
}

// ── Pricing Plans ───────────────────────────────────────────────────────────

export async function savePricingPlanAction(input: unknown): Promise<ActionResult> {
  try {
    const actor = await requirePermission('content:write')
    const parsed = pricingPlanInputSchema.safeParse(input)
    if (!parsed.success) {
      return { ok: false, error: parsed.error.issues[0]?.message ?? 'Invalid pricing plan.' }
    }
    if (parsed.data.status === 'published') {
      await requirePermission('content:publish')
    }

    const now = new Date()
    let targetId = parsed.data.id ?? null

    await db.transaction(async (tx) => {
      if (targetId) {
        await tx
          .update(pricingPlans)
          .set({
            slug: parsed.data.slug,
            name: parsed.data.name,
            price: parsed.data.price,
            billingPeriod: parsed.data.billingPeriod,
            captionText: parsed.data.captionText,
            priceAmount: parsed.data.priceAmount,
            altPriceText: parsed.data.altPriceText,
            altPeriodText: parsed.data.altPeriodText,
            altCaptionText: parsed.data.altCaptionText,
            altPriceAmount: parsed.data.altPriceAmount,
            description: parsed.data.description,
            featured: parsed.data.featured,
            ctaLabel: parsed.data.ctaLabel,
            status: parsed.data.status,
            updatedAt: now,
          })
          .where(eq(pricingPlans.id, targetId))

        await tx.delete(pricingFeatures).where(eq(pricingFeatures.planId, targetId))
      } else {
        const sortOrder = await getNextSortOrder(pricingPlans)
        const inserted = await tx
          .insert(pricingPlans)
          .values({
            slug: parsed.data.slug,
            name: parsed.data.name,
            price: parsed.data.price,
            billingPeriod: parsed.data.billingPeriod,
            captionText: parsed.data.captionText,
            priceAmount: parsed.data.priceAmount,
            altPriceText: parsed.data.altPriceText,
            altPeriodText: parsed.data.altPeriodText,
            altCaptionText: parsed.data.altCaptionText,
            altPriceAmount: parsed.data.altPriceAmount,
            description: parsed.data.description,
            featured: parsed.data.featured,
            ctaLabel: parsed.data.ctaLabel,
            status: parsed.data.status,
            sortOrder,
          })
          .returning({ id: pricingPlans.id })
        targetId = inserted[0]?.id ?? null
      }

      if (targetId && parsed.data.features.length > 0) {
        await tx.insert(pricingFeatures).values(
          parsed.data.features.map((label, index) => ({
            planId: targetId!,
            label,
            sortOrder: index,
          }))
        )
      }
    })

    await writeAuditLog({
      actor,
      action: parsed.data.id ? 'pricing.update' : 'pricing.create',
      entityType: 'pricing_plan',
      entityId: targetId,
      details: {
        slug: parsed.data.slug,
        status: parsed.data.status,
        hasAltPrice: Boolean(parsed.data.altPriceText),
      },
    })

    revalidatePublicContent([CACHE_TAGS.PRICING])
    revalidatePath('/admin/content')
    return { ok: true }
  } catch (err) {
    return formatActionError(err)
  }
}

export async function deletePricingPlanAction(id: string): Promise<ActionResult> {
  try {
    const actor = await requirePermission('content:delete')
    await db.delete(pricingPlans).where(eq(pricingPlans.id, id))
    await writeAuditLog({
      actor,
      action: 'pricing.delete',
      entityType: 'pricing_plan',
      entityId: id,
    })
    revalidatePublicContent([CACHE_TAGS.PRICING])
    revalidatePath('/admin/content')
    return { ok: true }
  } catch (err) {
    return formatActionError(err)
  }
}

// ── Team Members ────────────────────────────────────────────────────────────

export async function saveTeamMemberAction(input: unknown): Promise<ActionResult> {
  try {
    const actor = await requirePermission('content:write')
    const parsed = teamMemberInputSchema.safeParse(input)
    if (!parsed.success) {
      return { ok: false, error: parsed.error.issues[0]?.message ?? 'Invalid team member.' }
    }
    if (parsed.data.status === 'published') {
      await requirePermission('content:publish')
    }

    const now = new Date()
    if (parsed.data.id) {
      await db
        .update(teamMembers)
        .set({
          slug: parsed.data.slug,
          name: parsed.data.name,
          role: parsed.data.role,
          icon: parsed.data.icon,
          bio: parsed.data.bio,
          avatarMediaId: parsed.data.avatarMediaId ?? null,
          status: parsed.data.status,
          updatedAt: now,
        })
        .where(eq(teamMembers.id, parsed.data.id))

      await writeAuditLog({
        actor,
        action: 'team.update',
        entityType: 'team_member',
        entityId: parsed.data.id,
        details: { slug: parsed.data.slug, status: parsed.data.status },
      })
    } else {
      const sortOrder = await getNextSortOrder(teamMembers)
      const inserted = await db
        .insert(teamMembers)
        .values({
          slug: parsed.data.slug,
          name: parsed.data.name,
          role: parsed.data.role,
          icon: parsed.data.icon,
          bio: parsed.data.bio,
          avatarMediaId: parsed.data.avatarMediaId ?? null,
          status: parsed.data.status,
          sortOrder,
        })
        .returning({ id: teamMembers.id })

      await writeAuditLog({
        actor,
        action: 'team.create',
        entityType: 'team_member',
        entityId: inserted[0]?.id ?? null,
        details: { slug: parsed.data.slug, status: parsed.data.status },
      })
    }

    revalidatePublicContent([CACHE_TAGS.TEAM])
    revalidatePath('/admin/content')
    return { ok: true }
  } catch (err) {
    return formatActionError(err)
  }
}

export async function deleteTeamMemberAction(id: string): Promise<ActionResult> {
  try {
    const actor = await requirePermission('content:delete')
    await db.delete(teamMembers).where(eq(teamMembers.id, id))
    await writeAuditLog({ actor, action: 'team.delete', entityType: 'team_member', entityId: id })
    revalidatePublicContent([CACHE_TAGS.TEAM])
    revalidatePath('/admin/content')
    return { ok: true }
  } catch (err) {
    return formatActionError(err)
  }
}

// ── Testimonials ────────────────────────────────────────────────────────────

export async function saveTestimonialAction(input: unknown): Promise<ActionResult> {
  try {
    const actor = await requirePermission('content:write')
    const parsed = testimonialInputSchema.safeParse(input)
    if (!parsed.success) {
      return { ok: false, error: parsed.error.issues[0]?.message ?? 'Invalid testimonial.' }
    }
    if (parsed.data.status === 'published') {
      await requirePermission('content:publish')
    }

    const now = new Date()
    if (parsed.data.id) {
      await db
        .update(testimonials)
        .set({
          slug: parsed.data.slug,
          authorName: parsed.data.authorName,
          authorRole: parsed.data.authorRole,
          company: parsed.data.company,
          quote: parsed.data.quote,
          avatarMediaId: parsed.data.avatarMediaId ?? null,
          status: parsed.data.status,
          updatedAt: now,
        })
        .where(eq(testimonials.id, parsed.data.id))

      await writeAuditLog({
        actor,
        action: 'testimonial.update',
        entityType: 'testimonial',
        entityId: parsed.data.id,
        details: { slug: parsed.data.slug, status: parsed.data.status },
      })
    } else {
      const sortOrder = await getNextSortOrder(testimonials)
      const inserted = await db
        .insert(testimonials)
        .values({
          slug: parsed.data.slug,
          authorName: parsed.data.authorName,
          authorRole: parsed.data.authorRole,
          company: parsed.data.company,
          quote: parsed.data.quote,
          avatarMediaId: parsed.data.avatarMediaId ?? null,
          status: parsed.data.status,
          sortOrder,
        })
        .returning({ id: testimonials.id })

      await writeAuditLog({
        actor,
        action: 'testimonial.create',
        entityType: 'testimonial',
        entityId: inserted[0]?.id ?? null,
        details: { slug: parsed.data.slug, status: parsed.data.status },
      })
    }

    revalidatePublicContent([CACHE_TAGS.TESTIMONIALS])
    revalidatePath('/admin/content')
    return { ok: true }
  } catch (err) {
    return formatActionError(err)
  }
}

export async function deleteTestimonialAction(id: string): Promise<ActionResult> {
  try {
    const actor = await requirePermission('content:delete')
    await db.delete(testimonials).where(eq(testimonials.id, id))
    await writeAuditLog({
      actor,
      action: 'testimonial.delete',
      entityType: 'testimonial',
      entityId: id,
    })
    revalidatePublicContent([CACHE_TAGS.TESTIMONIALS])
    revalidatePath('/admin/content')
    return { ok: true }
  } catch (err) {
    return formatActionError(err)
  }
}

// ── Hero Stats ──────────────────────────────────────────────────────────────

export async function saveHeroStatAction(input: unknown): Promise<ActionResult> {
  try {
    const actor = await requirePermission('content:write')
    const parsed = heroStatInputSchema.safeParse(input)
    if (!parsed.success) {
      return { ok: false, error: parsed.error.issues[0]?.message ?? 'Invalid hero stat.' }
    }
    if (parsed.data.status === 'published') {
      await requirePermission('content:publish')
    }

    const now = new Date()
    if (parsed.data.id) {
      await db
        .update(heroStats)
        .set({
          slug: parsed.data.slug,
          value: parsed.data.value,
          label: parsed.data.label,
          status: parsed.data.status,
          updatedAt: now,
        })
        .where(eq(heroStats.id, parsed.data.id))

      await writeAuditLog({
        actor,
        action: 'hero_stat.update',
        entityType: 'hero_stat',
        entityId: parsed.data.id,
        details: { slug: parsed.data.slug, status: parsed.data.status },
      })
    } else {
      const sortOrder = await getNextSortOrder(heroStats)
      const inserted = await db
        .insert(heroStats)
        .values({
          slug: parsed.data.slug,
          value: parsed.data.value,
          label: parsed.data.label,
          status: parsed.data.status,
          sortOrder,
        })
        .returning({ id: heroStats.id })

      await writeAuditLog({
        actor,
        action: 'hero_stat.create',
        entityType: 'hero_stat',
        entityId: inserted[0]?.id ?? null,
        details: { slug: parsed.data.slug, status: parsed.data.status },
      })
    }

    revalidatePublicContent([CACHE_TAGS.HERO_STATS])
    revalidatePath('/admin/content')
    return { ok: true }
  } catch (err) {
    return formatActionError(err)
  }
}

export async function deleteHeroStatAction(id: string): Promise<ActionResult> {
  try {
    const actor = await requirePermission('content:delete')
    await db.delete(heroStats).where(eq(heroStats.id, id))
    await writeAuditLog({
      actor,
      action: 'hero_stat.delete',
      entityType: 'hero_stat',
      entityId: id,
    })
    revalidatePublicContent([CACHE_TAGS.HERO_STATS])
    revalidatePath('/admin/content')
    return { ok: true }
  } catch (err) {
    return formatActionError(err)
  }
}

// ── Shared Status & Reorder ─────────────────────────────────────────────────

export type ContentEntityKind =
  'service' | 'pricing_plan' | 'team_member' | 'testimonial' | 'hero_stat'

const ENTITY_TABLE_MAP = {
  service: { table: services, tag: CACHE_TAGS.SERVICES },
  pricing_plan: { table: pricingPlans, tag: CACHE_TAGS.PRICING },
  team_member: { table: teamMembers, tag: CACHE_TAGS.TEAM },
  testimonial: { table: testimonials, tag: CACHE_TAGS.TESTIMONIALS },
  hero_stat: { table: heroStats, tag: CACHE_TAGS.HERO_STATS },
} as const

export async function setContentStatusAction(
  kind: ContentEntityKind,
  id: string,
  status: ContentStatus
): Promise<ActionResult> {
  try {
    const actor = await requirePermission(
      status === 'published' ? 'content:publish' : 'content:write'
    )
    const cfg = ENTITY_TABLE_MAP[kind]
    await db.update(cfg.table).set({ status, updatedAt: new Date() }).where(eq(cfg.table.id, id))

    await writeAuditLog({
      actor,
      action: `${kind}.${status}`,
      entityType: kind,
      entityId: id,
    })

    revalidatePublicContent([cfg.tag])
    revalidatePath('/admin/content')
    return { ok: true }
  } catch (err) {
    return formatActionError(err)
  }
}

export async function reorderContentAction(
  kind: ContentEntityKind,
  id: string,
  direction: 'up' | 'down'
): Promise<ActionResult> {
  try {
    const actor = await requirePermission('content:write')
    const cfg = ENTITY_TABLE_MAP[kind]
    const swapped = await swapSortOrder(cfg.table, id, direction)
    if (swapped) {
      await writeAuditLog({
        actor,
        action: `${kind}.reorder`,
        entityType: kind,
        entityId: id,
        details: { direction },
      })
      revalidatePublicContent([cfg.tag])
      revalidatePath('/admin/content')
    }
    return { ok: true }
  } catch (err) {
    return formatActionError(err)
  }
}
