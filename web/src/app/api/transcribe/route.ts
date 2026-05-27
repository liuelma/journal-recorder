import { NextResponse } from 'next/server'
import { getSetting } from '@/lib/db'
import { writeFile } from 'fs/promises'
import path from 'path'
import { v4 as uuidv4 } from 'uuid'

export async function POST(request: Request) {
  const apiKey = getSetting('openai_key')
  if (!apiKey) {
    return NextResponse.json({ error: 'OpenAI API key not configured. Go to Settings.' }, { status: 400 })
  }

  const formData = await request.formData()
  const audioFile = formData.get('audio') as File | null
  if (!audioFile) {
    return NextResponse.json({ error: 'No audio file provided' }, { status: 400 })
  }

  // Save audio to disk so we can forward it to Whisper
  const bytes = await audioFile.arrayBuffer()
  const buffer = Buffer.from(bytes)
  const uploadsDir = path.join(process.cwd(), 'uploads')
  const filename = `${uuidv4()}.webm`
  const filepath = path.join(uploadsDir, filename)
  await writeFile(filepath, buffer)

  // Forward to Whisper API
  const whisperForm = new FormData()
  const blob = new Blob([buffer], { type: 'audio/webm' })
  whisperForm.append('file', blob, filename)
  whisperForm.append('model', 'whisper-1')
  whisperForm.append('response_format', 'json')

  const response = await fetch('https://api.openai.com/v1/audio/transcriptions', {
    method: 'POST',
    headers: { Authorization: `Bearer ${apiKey}` },
    body: whisperForm,
  })

  if (!response.ok) {
    const text = await response.text()
    return NextResponse.json({ error: `Whisper error: ${text}` }, { status: response.status })
  }

  const { text } = await response.json()
  return NextResponse.json({ transcript: text, audio_path: filepath, filename })
}
