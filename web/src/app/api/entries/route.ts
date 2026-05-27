import { NextResponse } from 'next/server'
import { getDb, syncFts } from '@/lib/db'
import { v4 as uuidv4 } from 'uuid'
import type { EntryWithMeta, Tag } from '@/lib/types'

// GET /api/entries?q=&category=&language=&from=&to=
export async function GET(request: Request) {
  const db = getDb()
  const { searchParams } = new URL(request.url)
  const q        = searchParams.get('q')?.trim()
  const category = searchParams.get('category')?.trim()
  const language = searchParams.get('language')?.trim()
  const from     = searchParams.get('from')?.trim()
  const to       = searchParams.get('to')?.trim()

  let entries: { id: string }[]

  if (q) {
    try {
      const ftsQuery = q.split(' ').map(w => `${w}*`).join(' ')
      entries = db.prepare(
        `SELECT e.* FROM entries e
         JOIN entries_fts f ON f.entry_id = e.id
         WHERE entries_fts MATCH ?
         ORDER BY e.created_at DESC`
      ).all(ftsQuery) as unknown as { id: string }[]
    } catch {
      entries = db.prepare(
        `SELECT * FROM entries WHERE title LIKE ? OR raw_transcript LIKE ? ORDER BY created_at DESC`
      ).all(`%${q}%`, `%${q}%`) as unknown as { id: string }[]
    }
  } else {
    entries = db.prepare('SELECT * FROM entries ORDER BY created_at DESC').all() as unknown as { id: string }[]
  }

  // Apply in-memory filters for category, language, date range
  entries = (entries as any[]).filter((e: any) => {
    if (category && e.category !== category) return false
    if (language && e.language !== language) return false
    if (from && e.created_at < from) return false
    if (to) {
      // Include the full "to" day
      const toEnd = to.length === 10 ? to + 'T23:59:59' : to
      if (e.created_at > toEnd) return false
    }
    return true
  }) as unknown as { id: string }[]

  const result: EntryWithMeta[] = (entries as any[]).map((entry: any) => ({
    ...entry,
    tags: db.prepare(
      `SELECT t.* FROM tags t JOIN entry_tags et ON et.tag_id = t.id WHERE et.entry_id = ?`
    ).all(entry.id) as unknown as Tag[],
    cover_media: db.prepare(
      `SELECT filename, media_type FROM entry_media WHERE entry_id = ? ORDER BY created_at ASC LIMIT 1`
    ).get(entry.id) as { filename: string; media_type: string } | undefined ?? null,
  }))

  return NextResponse.json(result)
}

// POST /api/entries  — creates a pending entry immediately
export async function POST(request: Request) {
  const db = getDb()
  const body = await request.json()
  const now = new Date().toISOString()
  const id = uuidv4()

  db.prepare(`
    INSERT INTO entries (id, title, raw_transcript, audio_file_path, audio_duration, created_at, updated_at, is_processed)
    VALUES (?, ?, ?, ?, ?, ?, ?, 'pending')
  `).run(id, body.title ?? 'Processing…', '', body.audio_file_path ?? null, body.audio_duration ?? null, now, now)

  // Seed FTS row
  try {
    db.prepare(
      `INSERT INTO entries_fts (entry_id, title, raw_transcript, bullets_text, tags_text) VALUES (?, ?, '', '', '')`
    ).run(id, body.title ?? '')
  } catch { /* FTS not available */ }

  return NextResponse.json({ id }, { status: 201 })
}
