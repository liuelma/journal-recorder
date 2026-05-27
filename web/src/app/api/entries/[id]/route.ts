import { NextResponse } from 'next/server'
import { getDb, syncFts } from '@/lib/db'
import { v4 as uuidv4 } from 'uuid'
import type { FullEntry, Tag, Bullet } from '@/lib/types'

// GET /api/entries/:id
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const db = getDb()
  const entry = db.prepare('SELECT * FROM entries WHERE id = ?').get(id) as any
  if (!entry) return NextResponse.json({ error: 'Not found' }, { status: 404 })

  const bullets = db.prepare(
    'SELECT * FROM bullets WHERE entry_id = ? ORDER BY position'
  ).all(id) as unknown as Bullet[]

  const tags = db.prepare(
    'SELECT t.* FROM tags t JOIN entry_tags et ON et.tag_id = t.id WHERE et.entry_id = ?'
  ).all(id) as unknown as Tag[]

  const media = db.prepare(
    'SELECT * FROM entry_media WHERE entry_id = ? ORDER BY created_at ASC'
  ).all(id) as unknown as FullEntry['media']

  const full: FullEntry = {
    ...entry,
    bullets: bullets.map(b => ({ ...b, is_edited: Boolean(b.is_edited) })),
    tags,
    media,
  }
  return NextResponse.json(full)
}

// PATCH /api/entries/:id  — update title or mark processing complete/failed
export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const db = getDb()
  const body = await request.json()
  const now = new Date().toISOString()

  const entry = db.prepare('SELECT * FROM entries WHERE id = ?').get(id) as any
  if (!entry) return NextResponse.json({ error: 'Not found' }, { status: 404 })

  if (body.action === 'complete') {
    // Save transcript, title, bullets, tags, category, language
    db.prepare(`
      UPDATE entries SET title = ?, raw_transcript = ?, is_processed = 'completed',
      processing_error = NULL, category = ?, language = ?, advice = ?,
      audio_file_path = COALESCE(?, audio_file_path), updated_at = ? WHERE id = ?
    `).run(body.title, body.raw_transcript, body.category ?? null, body.language ?? null, body.advice ?? null, body.audio_file_path ?? null, now, id)

    // Replace bullets
    db.prepare('DELETE FROM bullets WHERE entry_id = ?').run(id)
    const insertBullet = db.prepare(`
      INSERT INTO bullets (id, entry_id, content, position, is_edited, created_at, updated_at)
      VALUES (?, ?, ?, ?, 0, ?, ?)
    `)
    ;(body.bullets as string[]).forEach((content, i) => {
      insertBullet.run(uuidv4(), id, content, i, now, now)
    })

    // Upsert tags
    const insertTag = db.prepare('INSERT OR IGNORE INTO tags (id, name) VALUES (?, ?)')
    const linkTag = db.prepare('INSERT OR IGNORE INTO entry_tags (entry_id, tag_id) VALUES (?, ?)')
    db.prepare('DELETE FROM entry_tags WHERE entry_id = ?').run(id)
    ;(body.keywords as string[]).forEach(name => {
      const normalised = name.toLowerCase().trim()
      if (!normalised) return
      insertTag.run(uuidv4(), normalised)
      const tag = db.prepare('SELECT id FROM tags WHERE name = ? COLLATE NOCASE').get(normalised) as { id: string }
      if (tag) linkTag.run(id, tag.id)
    })

    syncFts(db, id)

  } else if (body.action === 'fail') {
    db.prepare(`
      UPDATE entries SET is_processed = 'failed', processing_error = ?, updated_at = ? WHERE id = ?
    `).run(body.error, now, id)

  } else if (body.title !== undefined) {
    db.prepare('UPDATE entries SET title = ?, updated_at = ? WHERE id = ?').run(body.title, now, id)
    syncFts(db, id)

  } else if (body.category !== undefined || body.language !== undefined) {
    if (body.category !== undefined) {
      db.prepare('UPDATE entries SET category = ?, updated_at = ? WHERE id = ?').run(body.category || null, now, id)
    }
    if (body.language !== undefined) {
      db.prepare('UPDATE entries SET language = ?, updated_at = ? WHERE id = ?').run(body.language || null, now, id)
    }

  } else if (body.tags !== undefined) {
    // Replace all tags for this entry
    db.prepare('DELETE FROM entry_tags WHERE entry_id = ?').run(id)
    const insertTag = db.prepare('INSERT OR IGNORE INTO tags (id, name) VALUES (?, ?)')
    const linkTag = db.prepare('INSERT OR IGNORE INTO entry_tags (entry_id, tag_id) VALUES (?, ?)')
    ;(body.tags as string[]).forEach(name => {
      const normalised = name.toLowerCase().trim()
      if (!normalised) return
      insertTag.run(uuidv4(), normalised)
      const tag = db.prepare('SELECT id FROM tags WHERE name = ? COLLATE NOCASE').get(normalised) as { id: string }
      if (tag) linkTag.run(id, tag.id)
    })
    syncFts(db, id)
  }

  return NextResponse.json({ ok: true })
}

// DELETE /api/entries/:id
export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const db = getDb()
  db.prepare('DELETE FROM entries WHERE id = ?').run(id)
  try { db.prepare('DELETE FROM entries_fts WHERE entry_id = ?').run(id) } catch { /* FTS */ }
  return NextResponse.json({ ok: true })
}
