import { NextResponse } from 'next/server'
import { getDb } from '@/lib/db'

const NOTION_API = 'https://api.notion.com/v1'
const NOTION_VERSION = '2022-06-28'

function headers(token: string) {
  return {
    'Authorization': `Bearer ${token}`,
    'Notion-Version': NOTION_VERSION,
    'Content-Type': 'application/json',
  }
}

const CATEGORY_META: Record<string, { label: string; emoji: string }> = {
  feelings:      { label: 'Feelings',      emoji: '💭' },
  tasks:         { label: 'Tasks',         emoji: '✅' },
  documentation: { label: 'Documentation', emoji: '📝' },
  reflection:    { label: 'Reflection',    emoji: '🔍' },
  memory:        { label: 'Memory',        emoji: '✨' },
  ideas:         { label: 'Ideas',         emoji: '💡' },
}

function buildBlocks(entry: any, bullets: any[], tags: any[]) {
  const blocks: any[] = []

  // ── Metadata callout ──────────────────────────────────────────────────────
  const metaParts: string[] = [
    `📅 ${new Date(entry.created_at).toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}`,
  ]
  if (entry.audio_duration) {
    const m = Math.floor(entry.audio_duration / 60)
    const s = String(Math.round(entry.audio_duration % 60)).padStart(2, '0')
    metaParts.push(`⏱ ${m}:${s} recording`)
  }
  if (entry.category && CATEGORY_META[entry.category]) {
    const c = CATEGORY_META[entry.category]
    metaParts.push(`${c.emoji} ${c.label}`)
  }
  if (entry.language && entry.language !== 'English') {
    metaParts.push(`🌐 ${entry.language}`)
  }
  if (tags.length > 0) {
    metaParts.push(`🏷 ${tags.map((t: any) => t.name).join(', ')}`)
  }

  blocks.push({
    type: 'callout',
    callout: {
      rich_text: [{ type: 'text', text: { content: metaParts.join('  ·  ') } }],
      icon: { type: 'emoji', emoji: '📓' },
      color: 'gray_background',
    },
  })

  // ── Summary bullets ───────────────────────────────────────────────────────
  if (bullets.length > 0) {
    blocks.push({
      type: 'heading_2',
      heading_2: { rich_text: [{ type: 'text', text: { content: 'Summary' } }], is_toggleable: false },
    })
    for (const b of bullets) {
      blocks.push({
        type: 'bulleted_list_item',
        bulleted_list_item: { rich_text: [{ type: 'text', text: { content: b.content } }] },
      })
    }
  }

  // ── AI Wisdom ─────────────────────────────────────────────────────────────
  if (entry.advice) {
    blocks.push({ type: 'divider', divider: {} })
    blocks.push({
      type: 'callout',
      callout: {
        rich_text: [{ type: 'text', text: { content: entry.advice } }],
        icon: { type: 'emoji', emoji: '✨' },
        color: 'yellow_background',
      },
    })
  }

  // ── Raw transcript (toggle, chunked at 1999 chars) ────────────────────────
  if (entry.raw_transcript) {
    blocks.push({ type: 'divider', divider: {} })
    const MAX = 1999
    const chunks: string[] = []
    let rem: string = entry.raw_transcript
    while (rem.length > 0) { chunks.push(rem.slice(0, MAX)); rem = rem.slice(MAX) }

    blocks.push({
      type: 'toggle',
      toggle: {
        rich_text: [{ type: 'text', text: { content: 'Raw transcript' }, annotations: { italic: true } }],
        children: chunks.map(chunk => ({
          type: 'paragraph',
          paragraph: { rich_text: [{ type: 'text', text: { content: chunk } }] },
        })),
      },
    })
  }

  return blocks
}

async function syncOne(
  token: string,
  parentId: string,
  parentType: string,
  entryId: string,
  db: ReturnType<typeof getDb>
): Promise<{ ok: boolean; pageId?: string; error?: string }> {
  const entry = db.prepare('SELECT * FROM entries WHERE id = ?').get(entryId) as any
  if (!entry || entry.is_processed !== 'completed') return { ok: false, error: 'Entry not ready' }

  const bullets = db.prepare('SELECT * FROM bullets WHERE entry_id = ? ORDER BY position').all(entryId) as any[]
  const tags    = db.prepare('SELECT t.* FROM tags t JOIN entry_tags et ON et.tag_id = t.id WHERE et.entry_id = ?').all(entryId) as any[]
  const blocks  = buildBlocks(entry, bullets, tags)
  const title   = entry.title || 'Untitled'

  // ── Update existing page ──────────────────────────────────────────────────
  if (entry.notion_page_id) {
    const check = await fetch(`${NOTION_API}/pages/${entry.notion_page_id}`, { headers: headers(token) })
    if (check.ok) {
      // Update title
      await fetch(`${NOTION_API}/pages/${entry.notion_page_id}`, {
        method: 'PATCH',
        headers: headers(token),
        body: JSON.stringify({ properties: { title: { title: [{ type: 'text', text: { content: title } }] } } }),
      })
      // Delete existing blocks then re-append
      const childRes = await fetch(`${NOTION_API}/blocks/${entry.notion_page_id}/children?page_size=100`, { headers: headers(token) })
      if (childRes.ok) {
        const { results } = await childRes.json()
        await Promise.all(results.map((b: any) =>
          fetch(`${NOTION_API}/blocks/${b.id}`, { method: 'DELETE', headers: headers(token) })
        ))
      }
      await fetch(`${NOTION_API}/blocks/${entry.notion_page_id}/children`, {
        method: 'PATCH',
        headers: headers(token),
        body: JSON.stringify({ children: blocks }),
      })
      return { ok: true, pageId: entry.notion_page_id }
    }
    // Page was deleted in Notion — fall through to create a new one
    db.prepare('UPDATE entries SET notion_page_id = NULL WHERE id = ?').run(entryId)
  }

  // ── Create new page ───────────────────────────────────────────────────────
  const parent = parentType === 'page'
    ? { page_id: parentId }
    : { database_id: parentId }

  // For databases: find the actual name of the title property (user may have renamed it)
  let titlePropName = 'title'
  if (parentType === 'database') {
    const dbMeta = await fetch(`${NOTION_API}/databases/${parentId}`, { headers: headers(token) })
    if (dbMeta.ok) {
      const meta = await dbMeta.json()
      const titleKey = Object.keys(meta.properties ?? {}).find(k => meta.properties[k].type === 'title')
      if (titleKey) titlePropName = titleKey
    }
  }

  const createRes = await fetch(`${NOTION_API}/pages`, {
    method: 'POST',
    headers: headers(token),
    body: JSON.stringify({
      parent,
      properties: { [titlePropName]: { title: [{ type: 'text', text: { content: title } }] } },
      children: blocks,
    }),
  })

  if (!createRes.ok) {
    const err = await createRes.json().catch(() => ({}))
    return { ok: false, error: err.message ?? 'Failed to create Notion page' }
  }

  const page = await createRes.json()
  db.prepare('UPDATE entries SET notion_page_id = ? WHERE id = ?').run(page.id, entryId)
  return { ok: true, pageId: page.id }
}

export async function POST(request: Request) {
  const db = getDb()
  const token      = (db.prepare('SELECT value FROM settings WHERE key = ?').get('notion_token') as any)?.value
  const parentId   = (db.prepare('SELECT value FROM settings WHERE key = ?').get('notion_parent_id') as any)?.value
  const parentType = (db.prepare('SELECT value FROM settings WHERE key = ?').get('notion_parent_type') as any)?.value ?? 'database'

  if (!token || !parentId) {
    return NextResponse.json({ error: 'Notion not connected. Go to Settings.' }, { status: 400 })
  }

  const body = await request.json()

  // ── Single entry ──────────────────────────────────────────────────────────
  if (body.entryId) {
    const result = await syncOne(token, parentId, parentType, body.entryId, db)
    if (!result.ok) return NextResponse.json({ error: result.error }, { status: 500 })
    return NextResponse.json({ ok: true, pageId: result.pageId })
  }

  // ── Bulk sync ─────────────────────────────────────────────────────────────
  if (body.all) {
    const entries = db.prepare("SELECT id FROM entries WHERE is_processed = 'completed'").all() as { id: string }[]
    let synced = 0, errors = 0
    let firstError: string | undefined
    for (const { id } of entries) {
      const r = await syncOne(token, parentId, parentType, id, db)
      if (r.ok) { synced++ } else { errors++; firstError ??= r.error }
    }
    return NextResponse.json({ ok: true, synced, errors, firstError })
  }

  return NextResponse.json({ error: 'Provide entryId or all:true' }, { status: 400 })
}
