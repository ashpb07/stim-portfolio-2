// @vitest-environment node
import { config } from 'dotenv'
import { afterAll, describe, expect, it, vi } from 'vitest'
import { and, desc, eq } from 'drizzle-orm'

config({ path: '.env.local', override: false })

const hasDb = Boolean(process.env.DATABASE_URL && process.env.BETTER_AUTH_SECRET)

const revalidatePathMock = vi.fn()
const revalidateTagMock = vi.fn()

vi.mock('next/cache', () => ({
  revalidatePath: revalidatePathMock,
  revalidateTag: revalidateTagMock,
  unstable_cache: <T extends (...args: unknown[]) => unknown>(fn: T) => fn,
}))

type MockRole = 'anonymous' | 'editor' | 'admin'
let currentMockRole: MockRole = 'admin'

vi.mock('@/lib/auth/permissions', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/auth/permissions')>()
  return {
    ...actual,
    requirePermission: vi.fn(async (permission: Parameters<typeof actual.hasPermission>[1]) => {
      if (currentMockRole === 'anonymous') {
        throw new actual.UnauthorizedError()
      }
      if (!actual.hasPermission(currentMockRole, permission)) {
        throw new actual.ForbiddenError()
      }
      return {
        user: {
          id: null as unknown as string,
          name: `Test ${currentMockRole}`,
          email: `test-${currentMockRole}@example.com`,
          role: currentMockRole,
        },
        sessionId: 'test-session',
      }
    }),
  }
})

describe.skipIf(!hasDb)('Section Visibility Admin Action & Permissions (DB)', () => {
  let originalVisibility: Record<string, boolean> | null = null
  const createdAuditIds: string[] = []

  afterAll(async () => {
    if (!hasDb) return
    const { db, auditLogs, siteSettings } = await import('@/db')
    if (originalVisibility !== null) {
      await db
        .update(siteSettings)
        .set({ sectionVisibility: originalVisibility })
        .where(eq(siteSettings.id, 1))
    }
    for (const id of createdAuditIds) {
      await db.delete(auditLogs).where(eq(auditLogs.id, id))
    }
  })

  it('enforces admin-only permission, updates section_visibility, writes audit log, and revalidates caches', async () => {
    const { db, auditLogs, siteSettings } = await import('@/db')
    const { updateSectionVisibilityAction } = await import('@/app/admin/actions/settings')

    const initialRows = await db
      .select({ sectionVisibility: siteSettings.sectionVisibility })
      .from(siteSettings)
      .where(eq(siteSettings.id, 1))
    expect(initialRows[0]).toBeTruthy()
    originalVisibility = (initialRows[0]?.sectionVisibility ?? {}) as Record<string, boolean>

    // 1. Anonymous user cannot toggle
    currentMockRole = 'anonymous'
    const anonRes = await updateSectionVisibilityAction({ sectionId: 'projects', visible: false })
    expect(anonRes.ok).toBe(false)

    // 2. Editor cannot toggle
    currentMockRole = 'editor'
    const editorRes = await updateSectionVisibilityAction({ sectionId: 'projects', visible: false })
    expect(editorRes.ok).toBe(false)

    // 3. Admin can toggle off
    currentMockRole = 'admin'
    revalidatePathMock.mockClear()
    revalidateTagMock.mockClear()

    const adminOffRes = await updateSectionVisibilityAction({
      sectionId: 'projects',
      visible: false,
    })
    expect(adminOffRes).toEqual({
      ok: true,
      data: { sectionVisibility: { ...originalVisibility, projects: false } },
    })

    // Verify DB persisted
    const afterOffRows = await db
      .select({ sectionVisibility: siteSettings.sectionVisibility })
      .from(siteSettings)
      .where(eq(siteSettings.id, 1))
    expect(afterOffRows[0]?.sectionVisibility).toMatchObject({ projects: false })

    // Verify audit log written
    const offLogs = await db
      .select()
      .from(auditLogs)
      .where(
        and(
          eq(auditLogs.action, 'section.visibility_changed'),
          eq(auditLogs.entityType, 'site_settings'),
          eq(auditLogs.entityId, '1')
        )
      )
      .orderBy(desc(auditLogs.createdAt))
      .limit(1)

    expect(offLogs[0]).toBeTruthy()
    createdAuditIds.push(offLogs[0]!.id)
    expect(offLogs[0]?.details).toMatchObject({
      sectionId: 'projects',
      oldValue: true,
      newValue: false,
    })

    // Verify revalidation called for home, projects, sitemap, settings
    expect(revalidatePathMock).toHaveBeenCalledWith('/')
    expect(revalidatePathMock).toHaveBeenCalledWith('/projects')
    expect(revalidatePathMock).toHaveBeenCalledWith('/projects/[slug]', 'page')
    expect(revalidatePathMock).toHaveBeenCalledWith('/sitemap.xml')
    expect(revalidatePathMock).toHaveBeenCalledWith('/admin/settings')
    expect(revalidatePathMock).toHaveBeenCalledWith('/admin/projects')
    expect(revalidateTagMock).toHaveBeenCalledWith('site-settings', { expire: 0 })
    expect(revalidateTagMock).toHaveBeenCalledWith('projects', { expire: 0 })

    // 4. Admin can toggle back on
    const adminOnRes = await updateSectionVisibilityAction({
      sectionId: 'projects',
      visible: true,
    })
    expect(adminOnRes.ok).toBe(true)

    const onLogs = await db
      .select()
      .from(auditLogs)
      .where(
        and(
          eq(auditLogs.action, 'section.visibility_changed'),
          eq(auditLogs.entityType, 'site_settings'),
          eq(auditLogs.entityId, '1')
        )
      )
      .orderBy(desc(auditLogs.createdAt))
      .limit(1)

    if (onLogs[0] && onLogs[0].id !== offLogs[0]?.id) {
      createdAuditIds.push(onLogs[0].id)
    }
    expect(onLogs[0]?.details).toMatchObject({
      sectionId: 'projects',
      oldValue: false,
      newValue: true,
    })
  }, 20000)
})
