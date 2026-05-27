import { NextResponse } from 'next/server'
import { getDb } from '@/lib/db'

const NOTION_API = 'https://api.notion.com/v1'
const NOTION_VERSION = '2022-06-28'

function notionHeaders(token: string) {
  return { 'Authorization': `Bearer ${token}`, 'Notion-Version': NOTION_VERSION }
}

// Extract a Notion ID from whatever the user pastes:
// - bare UUID, no-dash hex, full URL, or slug like "My-Page-Title-{32hexchars}"
function normaliseId(raw: string): string | null {
  const trimmed = raw.trim()
  const uuidMatch = trimmed.match(/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})/i)
  if (uuidMatch) return uuidMatch[1].toLowerCase()
  const hexRun = trimmed.match(/[0-9a-f]{32}/i)
  if (hexRun) {
    const h = hexRun[0].toLowerCase()
    return `${h.slice(0,8)}-${h.slice(8,12)}-${h.slice(12,16)}-${h.slice(16,20)}-${h.slice(20)}`
  }
  return null
}

// POST — verify and save credentials
export async function POST(request: Request) {
  const { token, databaseId } = await request.json()
  if (!token?.trim() || !databaseId?.trim()) {
    return NextResponse.json({ error: 'Token and database ID are required' }, { status: 400 })
  }

  const id = normaliseId(databaseId)
  if (!id) {
    return NextResponse.json(
      { error: 'Could not find a valid ID in what you pasted. Copy just the ID or the full Notion page URL.' },
      { status: 400 }
    )
  }

  // Try as a database first
  const dbRes = await fetch(`${NOTION_API}/databases/${id}`, { headers: notionHeaders(token) })
  if (dbRes.ok) {
    const data = await dbRes.json()
    const title = data.title?.[0]?.plain_text ?? 'Untitled'
    const db = getDb()
    db.prepare('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)').run('notion_token', token.trim())
    db.prepare('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)').run('notion_parent_id', id)
    db.prepare('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)').run('notion_parent_type', 'database')
    return NextResponse.json({ ok: true, title })
  }

  // Fall back to treating it as a page
  const pageRes = await fetch(`${NOTION_API}/pages/${id}`, { headers: notionHeaders(token) })
  if (pageRes.ok) {
    const data = await pageRes.json()
    // Page title lives in properties.title or properties[first-key]
    const titleProp = data.properties?.title?.title ?? data.properties?.Name?.title ?? []
    const title = titleProp[0]?.plain_text ?? 'Untitled page'
    const db = getDb()
    db.prepare('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)').run('notion_token', token.trim())
    db.prepare('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)').run('notion_parent_id', id)
    db.prepare('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)').run('notion_parent_type', 'page')
    return NextResponse.json({ ok: true, title })
  }

  const err = await pageRes.json().catch(() => ({}))
  return NextResponse.json(
    { error: err.message ?? 'Could not access this page or database. Make sure you shared it with your integration.' },
    { status: 400 }
  )
}

// GET — return current connection status
export async function GET() {
  const db = getDb()
  const token      = (db.prepare('SELECT value FROM settings WHERE key = ?').get('notion_token') as any)?.value
  const parentId   = (db.prepare('SELECT value FROM settings WHERE key = ?').get('notion_parent_id') as any)?.value
  const parentType = (db.prepare('SELECT value FROM settings WHERE key = ?').get('notion_parent_type') as any)?.value
  if (!token || !parentId) return NextResponse.json({ connected: false })

  const endpoint = parentType === 'page'
    ? `${NOTION_API}/pages/${parentId}`
    : `${NOTION_API}/databases/${parentId}`

  const res = await fetch(endpoint, { headers: notionHeaders(token) })
  if (!res.ok) return NextResponse.json({ connected: false })

  const data = await res.json()
  const title = parentType === 'page'
    ? (data.properties?.title?.title?.[0]?.plain_text ?? data.properties?.Name?.title?.[0]?.plain_text ?? 'Untitled page')
    : (data.title?.[0]?.plain_text ?? 'Untitled')

  return NextResponse.json({ connected: true, title, parentId, parentType })
}

// DELETE — disconnect
export async function DELETE() {
  const db = getDb()
  for (const key of ['notion_token', 'notion_parent_id', 'notion_parent_type']) {
    db.prepare('DELETE FROM settings WHERE key = ?').run(key)
  }
  return NextResponse.json({ ok: true })
}
