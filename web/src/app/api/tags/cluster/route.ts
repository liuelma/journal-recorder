import { NextResponse } from 'next/server'
import { getDb, getSetting } from '@/lib/db'

export interface TagCluster {
  name: string
  tags: string[]
  entryCount: number
}

export async function GET() {
  const db = getDb()
  const apiKey = getSetting('anthropic_key')

  // Fetch all tags with how many entries use them
  const rows = db.prepare(`
    SELECT t.name, COUNT(et.entry_id) as cnt
    FROM tags t
    JOIN entry_tags et ON et.tag_id = t.id
    JOIN entries e ON e.id = et.entry_id
    WHERE e.is_processed = 'completed'
    GROUP BY t.name
    ORDER BY cnt DESC
  `).all() as { name: string; cnt: number }[]

  if (rows.length === 0) {
    return NextResponse.json({ clusters: [] })
  }

  // With ≤4 tags or no API key, skip clustering — each tag is its own cluster
  if (rows.length <= 4 || !apiKey) {
    const clusters: TagCluster[] = rows.map(r => ({
      name: r.name,
      tags: [r.name],
      entryCount: r.cnt,
    }))
    return NextResponse.json({ clusters })
  }

  const tagList = rows.map(r => `${r.name} (${r.cnt})`).join(', ')

  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'x-api-key': apiKey,
      'anthropic-version': '2023-06-01',
      'content-type': 'application/json',
    },
    body: JSON.stringify({
      model: 'claude-haiku-4-5-20251001',
      max_tokens: 800,
      system: `You group personal journal tags into semantic clusters for a look-back feature.
Return ONLY valid JSON — no prose, no markdown fences.
Output: [{"name":"Cluster Name","tags":["tag1","tag2"]}]
Rules:
- Cluster name: 2–4 words, descriptive (e.g. "Work & Career", "Mental Health", "Relationships")
- Tags about the same topic belong together even if worded differently
- A tag can stand alone as its own cluster if it doesn't fit others
- Every tag from the input must appear in exactly one cluster
- Use the same language as the tags (if tags are in Chinese, name clusters in Chinese)`,
      messages: [{
        role: 'user',
        content: `Group these tags into semantic clusters:\n${tagList}`,
      }],
    }),
  })

  if (!res.ok) {
    // Fall back to individual tags if Claude fails
    const clusters: TagCluster[] = rows.map(r => ({ name: r.name, tags: [r.name], entryCount: r.cnt }))
    return NextResponse.json({ clusters })
  }

  const data = await res.json()
  let rawText: string = data.content?.[0]?.text ?? '[]'
  rawText = rawText.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '').trim()

  let parsed: { name: string; tags: string[] }[] = []
  try {
    parsed = JSON.parse(rawText)
  } catch {
    const clusters: TagCluster[] = rows.map(r => ({ name: r.name, tags: [r.name], entryCount: r.cnt }))
    return NextResponse.json({ clusters })
  }

  // Count entries per cluster (union of entry sets for all tags in cluster)
  const clusters: TagCluster[] = parsed.map(cluster => {
    const placeholders = cluster.tags.map(() => '?').join(',')
    const countRow = db.prepare(`
      SELECT COUNT(DISTINCT et.entry_id) as cnt
      FROM entry_tags et
      JOIN tags t ON t.id = et.tag_id
      JOIN entries e ON e.id = et.entry_id
      WHERE t.name IN (${placeholders}) COLLATE NOCASE
      AND e.is_processed = 'completed'
    `).get(...cluster.tags) as { cnt: number }
    return { name: cluster.name, tags: cluster.tags, entryCount: countRow?.cnt ?? 0 }
  }).filter(c => c.tags.length > 0)

  return NextResponse.json({ clusters })
}
