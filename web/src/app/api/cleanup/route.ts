import { NextResponse } from 'next/server'
import { getDb } from '@/lib/db'

// DELETE /api/cleanup — remove pending entries with no transcript or audio
export async function DELETE() {
  const db = getDb()
  const result = db.prepare(`
    DELETE FROM entries
    WHERE is_processed = 'pending'
    AND (raw_transcript = '' OR raw_transcript IS NULL)
    AND audio_file_path IS NULL
  `).run()

  return NextResponse.json({ deleted: result.changes })
}
