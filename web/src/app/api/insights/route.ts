import { NextResponse } from 'next/server'
import { getDb, getSetting } from '@/lib/db'

type Period = 'month' | '3months' | '6months' | 'all'

function periodFrom(period: Period): string | null {
  if (period === 'all') return null
  const d = new Date()
  if (period === 'month')   d.setDate(d.getDate() - 30)
  if (period === '3months') d.setMonth(d.getMonth() - 3)
  if (period === '6months') d.setMonth(d.getMonth() - 6)
  return d.toISOString()
}

const SYSTEM_PROMPT = `You are a thoughtful journaling companion helping someone understand how their thoughts, feelings, and inner life have evolved over time.

You will receive a series of their personal journal entries — all from the same theme or category — sorted oldest to newest. Each entry has a date, title, and key summary bullets.

Write a personal reflection for them (3–4 paragraphs, 200–250 words total):
1. Open with the overall arc — what has shifted? What has stayed the same?
2. Point to 1–2 specific turning points, patterns, or contrasts you notice in the entries
3. Close with a warm, encouraging insight about what this evolution says about them as a person

Rules:
- Write in flowing paragraphs — no bullet points, no headers
- Use second person ("you", "your") throughout
- Be warm but honest — don't gloss over struggles, acknowledge them with compassion
- Match the language the entries are written in (if entries are in Chinese, write in Chinese; if mixed, default to English)
- Do not mention the word "journal" or refer to this as an analysis
- Keep under 250 words`

export async function POST(request: Request) {
  const apiKey = getSetting('anthropic_key')
  if (!apiKey) {
    return NextResponse.json({ error: 'Anthropic API key not configured. Go to Settings.' }, { status: 400 })
  }

  const { focusType, focusValue, focusTags, focusLabel, period } = await request.json() as {
    focusType: 'category' | 'tags'
    focusValue?: string        // category value
    focusTags?: string[]       // array of tags (cluster)
    focusLabel?: string        // display name for the cluster
    period: Period
  }

  if (focusType === 'category' && !focusValue) {
    return NextResponse.json({ error: 'Select a category to analyse.' }, { status: 400 })
  }
  if (focusType === 'tags' && (!focusTags || focusTags.length === 0)) {
    return NextResponse.json({ error: 'Select a tag theme to analyse.' }, { status: 400 })
  }

  const db = getDb()
  const from = periodFrom(period)

  // ── Fetch matching entries ────────────────────────────────────────────────
  let rows: any[]
  if (focusType === 'category') {
    rows = db.prepare(`
      SELECT * FROM entries
      WHERE is_processed = 'completed' AND category = ?
      ${from ? "AND created_at >= ?" : ""}
      ORDER BY created_at ASC
    `).all(...(from ? [focusValue!, from] : [focusValue!])) as any[]
  } else {
    // tag cluster: DISTINCT entries matching ANY tag in the cluster
    const tags = focusTags!
    const placeholders = tags.map(() => '?').join(',')
    rows = db.prepare(`
      SELECT DISTINCT e.* FROM entries e
      JOIN entry_tags et ON et.entry_id = e.id
      JOIN tags t ON t.id = et.tag_id
      WHERE e.is_processed = 'completed'
      AND t.name IN (${placeholders}) COLLATE NOCASE
      ${from ? "AND e.created_at >= ?" : ""}
      ORDER BY e.created_at ASC
    `).all(...(from ? [...tags, from] : tags)) as any[]
  }

  if (rows.length < 2) {
    return NextResponse.json({
      error: rows.length === 0
        ? 'No entries found for this selection. Try a different category, tag, or time window.'
        : 'Only one entry found — need at least 2 to see how things evolved.',
    }, { status: 400 })
  }

  // Cap at 30 entries spread across the period to keep prompt size sane
  const entries = rows.length > 30
    ? [
        ...rows.slice(0, 10),
        ...rows.slice(Math.floor(rows.length / 2) - 5, Math.floor(rows.length / 2) + 5),
        ...rows.slice(-10),
      ].filter((e, i, a) => a.findIndex(x => x.id === e.id) === i)
    : rows

  // ── Format entries for Claude ─────────────────────────────────────────────
  const formatted = entries.map(e => {
    const date = new Date(e.created_at).toLocaleDateString('en-US', {
      year: 'numeric', month: 'long', day: 'numeric',
    })
    const bullets = (db.prepare(
      'SELECT content FROM bullets WHERE entry_id = ? ORDER BY position'
    ).all(e.id) as { content: string }[]).map(b => `• ${b.content}`).join('\n')
    return `[${date}]\nTitle: "${e.title}"\n${bullets || '(no summary)'}`
  }).join('\n\n')

  const displayLabel = focusLabel
    ?? (focusType === 'category'
      ? `category: ${focusValue}`
      : `tags: ${(focusTags ?? []).slice(0, 3).join(', ')}`)

  const userMessage = `These are my journal entries for the ${displayLabel}:\n\n${formatted}`

  // ── Call Claude ───────────────────────────────────────────────────────────
  const response = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'x-api-key': apiKey,
      'anthropic-version': '2023-06-01',
      'content-type': 'application/json',
    },
    body: JSON.stringify({
      model: 'claude-sonnet-4-6',
      max_tokens: 600,
      system: SYSTEM_PROMPT,
      messages: [{ role: 'user', content: userMessage }],
    }),
  })

  if (!response.ok) {
    const text = await response.text()
    return NextResponse.json({ error: `Claude error: ${text}` }, { status: response.status })
  }

  const data = await response.json()
  const analysis: string = data.content?.[0]?.text ?? ''

  return NextResponse.json({
    analysis,
    entryCount: rows.length,
    cappedAt: rows.length > 30 ? 30 : null,
  })
}
