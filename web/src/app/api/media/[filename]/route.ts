import { NextResponse } from 'next/server'
import { readFile } from 'fs/promises'
import path from 'path'

const MEDIA_DIR = path.join(process.cwd(), 'uploads', 'media')

const MIME: Record<string, string> = {
  jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png',
  gif: 'image/gif', webp: 'image/webp', heic: 'image/heic',
  mp4: 'video/mp4', mov: 'video/quicktime', webm: 'video/webm',
}

export async function GET(_req: Request, { params }: { params: Promise<{ filename: string }> }) {
  const { filename } = await params

  // Prevent path traversal
  if (filename.includes('..') || filename.includes('/')) {
    return NextResponse.json({ error: 'Invalid filename' }, { status: 400 })
  }

  const filepath = path.join(MEDIA_DIR, filename)
  try {
    const buffer = await readFile(filepath)
    const ext = filename.split('.').pop()?.toLowerCase() ?? ''
    const contentType = MIME[ext] ?? 'application/octet-stream'
    return new NextResponse(buffer, { headers: { 'Content-Type': contentType, 'Cache-Control': 'private, max-age=31536000' } })
  } catch {
    return NextResponse.json({ error: 'Not found' }, { status: 404 })
  }
}
