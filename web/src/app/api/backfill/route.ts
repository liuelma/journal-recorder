import { NextResponse } from 'next/server'
import { getDb, getSetting } from '@/lib/db'

const SYSTEM_PROMPT = `Given a journal transcript, return ONLY valid JSON with three fields:
- "category": one of "feelings", "tasks", "documentation", "reflection", "memory", "ideas"
- "language": the full English name of the primary language (e.g. "English", "Mandarin Chinese", "Spanish")
- "advice": 2-3 sentences of warm, resonant wisdom tailored to the emotional tone. If mood is heavy or dark, lead with compassion and encouragement. If positive, offer deepening insight. You may include a short attributed quote from a philosopher, writer, or historical figure if it fits naturally. Write in second person ("you"), warmly. Match the language of the transcript.

CRITICAL: Do NOT use double quotation marks (") inside any field value. Use language-native quote marks instead (e.g. 「」for Chinese, « » for French, ' for English). The output must be parseable by JSON.parse.

Output format (strict JSON, nothing else):
{"category":"...","language":"...","advice":"..."}`

// POST /api/backfill — classify all completed entries missing category or language
export async function POST() {
  const apiKey = getSetting('anthropic_key')
  if (!apiKey) {
    return NextResponse.json({ error: 'Anthropic API key not configured' }, { status: 400 })
  }

  const db = getDb()
  const entries = db.prepare(`
    SELECT id, raw_transcript FROM entries
    WHERE is_processed = 'completed'
    AND (category IS NULL OR language IS NULL OR advice IS NULL)
    AND raw_transcript != ''
  `).all() as unknown as { id: string; raw_transcript: string }[]

  if (entries.length === 0) {
    return NextResponse.json({ updated: 0, message: 'All entries already have category and language.' })
  }

  let updated = 0
  const errors: string[] = []

  for (const entry of entries) {
    try {
      const response = await fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        headers: {
          'x-api-key': apiKey,
          'anthropic-version': '2023-06-01',
          'content-type': 'application/json',
        },
        body: JSON.stringify({
          model: 'claude-haiku-4-5-20251001',
          max_tokens: 512,
          system: SYSTEM_PROMPT,
          messages: [{ role: 'user', content: entry.raw_transcript }],
        }),
      })

      if (!response.ok) {
        const errText = await response.text()
        errors.push(`${entry.id}: ${errText}`)
        continue
      }

      const data = await response.json()
      const raw: string = data.content?.[0]?.text ?? ''
      const cleaned = raw.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/,'').trim()
      const { category, language, advice } = JSON.parse(cleaned)

      db.prepare(`UPDATE entries SET category = ?, language = ?, advice = ? WHERE id = ?`)
        .run(category ?? null, language ?? null, advice ?? null, entry.id)
      updated++
    } catch (e: any) {
      errors.push(`${entry.id}: ${e?.message ?? 'unknown error'}`)
    }
  }

  return NextResponse.json({
    updated,
    total: entries.length,
    errors: errors.length > 0 ? errors : undefined,
  })
}
