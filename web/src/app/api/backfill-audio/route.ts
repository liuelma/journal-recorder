import { NextResponse } from 'next/server'
import { getDb } from '@/lib/db'
import { readdirSync, statSync } from 'fs'
import path from 'path'

const UPLOADS_DIR = path.join(process.cwd(), 'uploads')
const MATCH_WINDOW_MS = 2 * 60 * 1000 // ±2 minutes

export async function POST() {
  const db = getDb()

  let audioFiles: { filename: string; mtimeMs: number }[] = []
  try {
    audioFiles = readdirSync(UPLOADS_DIR)
      .filter(f => f.endsWith('.webm') || f.endsWith('.m4a'))
      .map(f => ({
        filename: f,
        mtimeMs: statSync(path.join(UPLOADS_DIR, f)).mtimeMs,
      }))
  } catch {
    return NextResponse.json({ error: 'uploads/ directory not found' }, { status: 500 })
  }

  if (audioFiles.length === 0) {
    return NextResponse.json({ linked: 0, message: 'No audio files found in uploads/' })
  }

  // Normalize any legacy "uploads/" prefix in existing paths
  const fixLegacy = db.prepare(`UPDATE entries SET audio_file_path = ? WHERE id = ?`)
  const allEntries = db.prepare(
    `SELECT id, created_at, audio_file_path FROM entries WHERE is_processed = 'completed'`
  ).all() as { id: string; created_at: string; audio_file_path: string | null }[]

  for (const entry of allEntries) {
    if (entry.audio_file_path?.startsWith('uploads/') || entry.audio_file_path?.startsWith('uploads\\')) {
      const normalized = entry.audio_file_path.replace(/^uploads[\\/]/, '')
      fixLegacy.run(normalized, entry.id)
      entry.audio_file_path = normalized
    }
  }

  // Reset ALL existing audio links so we do a clean re-match
  db.prepare(`UPDATE entries SET audio_file_path = NULL WHERE is_processed = 'completed'`).run()
  for (const entry of allEntries) entry.audio_file_path = null

  // Match each entry to the closest audio file (by mtime) within ±2 minutes.
  // The audio file is saved at almost the same instant the entry is first created,
  // so mtime ≈ created_at.
  const available = [...audioFiles]
  const update = db.prepare(`UPDATE entries SET audio_file_path = ? WHERE id = ?`)
  let linkedCount = 0

  // Sort entries by created_at so we match earliest first
  allEntries.sort((a, b) => a.created_at.localeCompare(b.created_at))

  for (const entry of allEntries) {
    const entryMs = new Date(entry.created_at).getTime()

    // Find closest available file within ±2 minutes
    let bestIdx = -1
    let bestDiff = Infinity
    for (let i = 0; i < available.length; i++) {
      const diff = Math.abs(available[i].mtimeMs - entryMs)
      if (diff < MATCH_WINDOW_MS && diff < bestDiff) {
        bestDiff = diff
        bestIdx = i
      }
    }

    if (bestIdx === -1) continue

    const best = available[bestIdx]
    update.run(best.filename, entry.id)
    available.splice(bestIdx, 1)
    linkedCount++
  }

  return NextResponse.json({
    linked: linkedCount,
    message: linkedCount > 0
      ? `Linked audio to ${linkedCount} entr${linkedCount === 1 ? 'y' : 'ies'}.`
      : 'No audio files matched entries within the ±2 minute window.',
  })
}
