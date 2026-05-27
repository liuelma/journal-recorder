import { NextResponse } from 'next/server'
import { getDb } from '@/lib/db'
import { writeFile } from 'fs/promises'
import path from 'path'
import { v4 as uuidv4 } from 'uuid'

const MEDIA_DIR = path.join(process.cwd(), 'uploads', 'media')
const MAX_SIZE = 50 * 1024 * 1024 // 50 MB

// POST /api/entries/:id/media — upload an image or video
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const db = getDb()

  const entry = db.prepare('SELECT id FROM entries WHERE id = ?').get(id)
  if (!entry) return NextResponse.json({ error: 'Entry not found' }, { status: 404 })

  const formData = await request.formData()
  const file = formData.get('file') as File | null
  if (!file) return NextResponse.json({ error: 'No file provided' }, { status: 400 })

  if (file.size > MAX_SIZE) {
    return NextResponse.json({ error: 'File too large (max 50 MB)' }, { status: 400 })
  }

  const isImage = file.type.startsWith('image/')
  const isVideo = file.type.startsWith('video/')
  if (!isImage && !isVideo) {
    return NextResponse.json({ error: 'Only images and videos are supported' }, { status: 400 })
  }

  const ext = file.name.split('.').pop() ?? (isImage ? 'jpg' : 'mp4')
  const filename = `${uuidv4()}.${ext}`
  const filepath = path.join(MEDIA_DIR, filename)

  const buffer = Buffer.from(await file.arrayBuffer())
  await writeFile(filepath, buffer)

  const mediaId = uuidv4()
  const now = new Date().toISOString()
  db.prepare(
    'INSERT INTO entry_media (id, entry_id, media_type, filename, created_at) VALUES (?, ?, ?, ?, ?)'
  ).run(mediaId, id, isImage ? 'image' : 'video', filename, now)

  return NextResponse.json({ id: mediaId, filename, media_type: isImage ? 'image' : 'video' }, { status: 201 })
}

// DELETE /api/entries/:id/media?mediaId=xxx
export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const { searchParams } = new URL(request.url)
  const mediaId = searchParams.get('mediaId')
  if (!mediaId) return NextResponse.json({ error: 'mediaId required' }, { status: 400 })

  const db = getDb()
  const row = db.prepare('SELECT filename FROM entry_media WHERE id = ? AND entry_id = ?').get(mediaId, id) as { filename: string } | undefined
  if (!row) return NextResponse.json({ error: 'Not found' }, { status: 404 })

  db.prepare('DELETE FROM entry_media WHERE id = ?').run(mediaId)

  try {
    const { unlink } = await import('fs/promises')
    await unlink(path.join(MEDIA_DIR, row.filename))
  } catch { /* file already gone */ }

  return NextResponse.json({ ok: true })
}
