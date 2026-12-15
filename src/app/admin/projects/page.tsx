import { redirect } from 'next/navigation'
import { asc, desc, eq, inArray } from 'drizzle-orm'
import { db, media, projectMedia, projects, siteSettings } from '@/db'
import { getOptionalSession, hasPermission } from '@/lib/auth/permissions'
import { isSectionVisible, parseSectionVisibility } from '@/lib/sections/visibility'
import ProjectsAdminClient, {
  type AdminProjectMediaRow,
  type AdminProjectRow,
} from '@/components/admin/ProjectsAdminClient'

export const dynamic = 'force-dynamic'

export default async function AdminProjectsPage() {
  const actor = await getOptionalSession()
  if (!actor) redirect('/login')
  if (!hasPermission(actor.user.role, 'content:read')) redirect('/admin')

  const [projectRows, mediaRows, settingsRows] = await Promise.all([
    db.select().from(projects).orderBy(asc(projects.sortOrder), asc(projects.createdAt)),
    db
      .select({
        id: media.id,
        publicId: media.publicId,
        secureUrl: media.secureUrl,
        resourceType: media.resourceType,
        altText: media.altText,
      })
      .from(media)
      .orderBy(desc(media.createdAt)),
    db
      .select({ sectionVisibility: siteSettings.sectionVisibility })
      .from(siteSettings)
      .where(eq(siteSettings.id, 1))
      .limit(1),
  ])

  const projectsSectionVisible = isSectionVisible(
    parseSectionVisibility(settingsRows[0]?.sectionVisibility),
    'projects'
  )

  const projectIds = projectRows.map((p) => p.id)
  const pmRows =
    projectIds.length > 0
      ? await db
          .select()
          .from(projectMedia)
          .where(inArray(projectMedia.projectId, projectIds))
          .orderBy(asc(projectMedia.sortOrder))
      : []

  const attachmentsByProject = new Map<string, AdminProjectMediaRow[]>()
  for (const pm of pmRows) {
    const list = attachmentsByProject.get(pm.projectId) ?? []
    list.push({
      id: pm.id,
      slot: pm.slot,
      mediaId: pm.mediaId,
      fallbackUrl: pm.fallbackUrl,
      altText: pm.altText,
      showInProductsCollage: pm.showInProductsCollage,
      productsSortOrder: pm.productsSortOrder,
    })
    attachmentsByProject.set(pm.projectId, list)
  }

  const formattedProjects: AdminProjectRow[] = projectRows.map((p) => ({
    id: p.id,
    slug: p.slug,
    numberLabel: p.numberLabel,
    category: p.category,
    title: p.title,
    summary: p.summary,
    description: p.description,
    clientName: p.clientName,
    projectUrl: p.projectUrl,
    deliverables: Array.isArray(p.deliverables) ? p.deliverables : [],
    featured: p.featured,
    status: p.status,
    sortOrder: p.sortOrder,
    mediaAttachments: attachmentsByProject.get(p.id) ?? [],
  }))

  return (
    <ProjectsAdminClient
      projects={formattedProjects}
      mediaOptions={mediaRows}
      projectsSectionVisible={projectsSectionVisible}
    />
  )
}
