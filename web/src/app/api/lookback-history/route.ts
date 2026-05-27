import { NextResponse } from 'next/server'
import { getDb } from '@/lib/db'
import { v4 as uuidv4 } from 'uuid'

export async function GET() {
  const db = getDb()
  const rows = db.prepare(
    'SELECT * FROM lookback_history ORDER BY created_at DESC LIMIT 20'
  ).all()
  return NextResponse.json(rows)
}

export async function POST(request: Request) {
  const body = await request.json()
  const db = getDb()
  const id = uuidv4()
  const now = new Date().toISOString()
  db.prepare(`
    INSERT INTO lookback_history (id, focus_type, focus_label, focus_value, period, analysis, entry_count, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `).run(id, body.focusType, body.focusLabel, body.focusValue ?? null, body.period, body.analysis, body.entryCount ?? 0, now)
  return NextResponse.json({ id, created_at: now })
}

export async function DELETE(request: Request) {
  const { searchParams } = new URL(request.url)
  const id = searchParams.get('id')
  if (!id) return NextResponse.json({ error: 'Missing id' }, { status: 400 })
  getDb().prepare('DELETE FROM lookback_history WHERE id = ?').run(id)
  return NextResponse.json({ ok: true })
}
