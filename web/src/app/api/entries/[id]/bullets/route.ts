import { NextResponse } from 'next/server'
import { getDb, syncFts } from '@/lib/db'
import { v4 as uuidv4 } from 'uuid'

// PUT /api/entries/:id/bullets  — replace all bullets (after user edits)
export async function PUT(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const db = getDb()
  const { bullets }: { bullets: { id?: string; content: string }[] } = await request.json()
  const now = new Date().toISOString()

  db.prepare('DELETE FROM bullets WHERE entry_id = ?').run(id)

  const insert = db.prepare(`
    INSERT INTO bullets (id, entry_id, content, position, is_edited, created_at, updated_at)
    VALUES (?, ?, ?, ?, 1, ?, ?)
  `)
  bullets.forEach((b, i) => {
    insert.run(b.id ?? uuidv4(), id, b.content, i, now, now)
  })

  syncFts(db, id)
  return NextResponse.json({ ok: true })
}
