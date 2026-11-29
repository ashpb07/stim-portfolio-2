import { NextResponse } from 'next/server'
import { sql } from 'drizzle-orm'
import { db, isDatabaseConfigured } from '@/db'

export const dynamic = 'force-dynamic'

export async function GET() {
  if (!isDatabaseConfigured()) {
    return NextResponse.json({ ok: false, database: 'unconfigured' }, { status: 503 })
  }

  try {
    await db.execute(sql`SELECT 1`)
    return NextResponse.json({ ok: true, database: 'connected' })
  } catch {
    return NextResponse.json({ ok: false, database: 'error' }, { status: 503 })
  }
}
