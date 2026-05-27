import { NextResponse } from 'next/server'
import { createReadStream, statSync } from 'fs'
import path from 'path'

const UPLOADS_DIR = path.join(process.cwd(), 'uploads')

export async function GET(req: Request, { params }: { params: Promise<{ filename: string }> }) {
  let { filename } = await params

  // Strip legacy "uploads/" prefix stored in old entries
  filename = filename.replace(/^uploads[\\/]/, '')

  if (filename.includes('..') || filename.includes('/')) {
    return NextResponse.json({ error: 'Invalid filename' }, { status: 400 })
  }

  const filepath = path.join(UPLOADS_DIR, filename)

  let stat: ReturnType<typeof statSync>
  try {
    stat = statSync(filepath)
  } catch {
    return NextResponse.json({ error: 'Not found' }, { status: 404 })
  }

  const ext = filename.split('.').pop()?.toLowerCase() ?? 'webm'
  const contentType = ext === 'webm' ? 'audio/webm' : ext === 'm4a' ? 'audio/mp4' : 'audio/mpeg'
  const total = stat.size

  const rangeHeader = req.headers.get('range')
  if (rangeHeader) {
    const [, rangeStr] = rangeHeader.split('=')
    const [startStr, endStr] = rangeStr.split('-')
    const start = parseInt(startStr, 10)
    const end = endStr ? parseInt(endStr, 10) : total - 1
    const chunkSize = end - start + 1

    const stream = createReadStream(filepath, { start, end })
    const chunks: Buffer[] = []
    for await (const chunk of stream) chunks.push(chunk as Buffer)
    const buffer = Buffer.concat(chunks)

    return new NextResponse(buffer, {
      status: 206,
      headers: {
        'Content-Type': contentType,
        'Content-Range': `bytes ${start}-${end}/${total}`,
        'Accept-Ranges': 'bytes',
        'Content-Length': String(chunkSize),
        'Cache-Control': 'private, max-age=31536000',
      },
    })
  }

  // Full file
  const stream = createReadStream(filepath)
  const chunks: Buffer[] = []
  for await (const chunk of stream) chunks.push(chunk as Buffer)
  const buffer = Buffer.concat(chunks)

  return new NextResponse(buffer, {
    status: 200,
    headers: {
      'Content-Type': contentType,
      'Accept-Ranges': 'bytes',
      'Content-Length': String(total),
      'Cache-Control': 'private, max-age=31536000',
    },
  })
}
