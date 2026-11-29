import { asc, eq } from 'drizzle-orm'
import type { PgColumn, PgTable } from 'drizzle-orm/pg-core'
import { db } from '@/db'

export async function swapSortOrder<
  TTable extends PgTable & {
    id: PgColumn
    sortOrder: PgColumn
    createdAt: PgColumn
  },
>(table: TTable, itemId: string, direction: 'up' | 'down'): Promise<boolean> {
  return db.transaction(async (tx) => {
    const rows = (await tx
      .select({
        id: table.id,
        sortOrder: table.sortOrder,
      })
      .from(table as PgTable)
      .orderBy(asc(table.sortOrder), asc(table.createdAt))) as Array<{
      id: string
      sortOrder: number
    }>

    const index = rows.findIndex((r) => r.id === itemId)
    if (index === -1) return false

    const targetIndex = direction === 'up' ? index - 1 : index + 1
    if (targetIndex < 0 || targetIndex >= rows.length) return false

    // Normalize sequential sortOrder so swapped neighbors always get distinct values
    for (let i = 0; i < rows.length; i++) {
      const row = rows[i]
      if (!row) continue
      let nextOrder = i
      if (i === index) nextOrder = targetIndex
      else if (i === targetIndex) nextOrder = index

      await tx
        .update(table as PgTable)
        .set({ sortOrder: nextOrder } as Record<string, unknown>)
        .where(eq(table.id, row.id))
    }

    return true
  })
}
