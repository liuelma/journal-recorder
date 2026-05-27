import { NextResponse } from 'next/server'
import { getDb } from '@/lib/db'

// GET /api/moods?from=YYYY-MM-DD&to=YYYY-MM-DD
export async function GET(request: Request) {
  const db = getDb()
  const { searchParams } = new URL(request.url)
  const from = searchParams.get('from')
  const to   = searchParams.get('to')

  let rows: { date: string; emojis: string }[]
  if (from && to) {
    rows = db.prepare(
      `SELECT date, emojis FROM daily_moods WHERE date >= ? AND date <= ? ORDER BY date`
    ).all(from, to) as unknown as typeof rows
  } else {
    rows = db.prepare(`SELECT date, emojis FROM daily_moods ORDER BY date`).all() as unknown as typeof rows
  }

  const result: Record<string, string[]> = {}
  for (const row of rows) {
    try { result[row.date] = JSON.parse(row.emojis) } catch { result[row.date] = [] }
  }
  return NextResponse.json(result)
}

// PUT /api/moods  — body: { date: "YYYY-MM-DD", emojis: string[] }
export async function PUT(request: Request) {
  const db = getDb()
  const { date, emojis } = await request.json()
  if (!date || !Array.isArray(emojis)) {
    return NextResponse.json({ error: 'date and emojis required' }, { status: 400 })
  }
  const capped = (emojis as string[]).slice(0, 10)
  const now = new Date().toISOString()
  db.prepare(
    `INSERT INTO daily_moods (date, emojis, updated_at) VALUES (?, ?, ?)
     ON CONFLICT(date) DO UPDATE SET emojis = excluded.emojis, updated_at = excluded.updated_at`
  ).run(date, JSON.stringify(capped), now)
  return NextResponse.json({ ok: true })
}
