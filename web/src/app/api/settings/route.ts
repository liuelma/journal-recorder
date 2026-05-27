import { NextResponse } from 'next/server'
import { getSetting, setSetting } from '@/lib/db'

export async function GET() {
  return NextResponse.json({
    openai_key: getSetting('openai_key') ? '••••••••' : '',
    anthropic_key: getSetting('anthropic_key') ? '••••••••' : '',
    has_openai: !!getSetting('openai_key'),
    has_anthropic: !!getSetting('anthropic_key'),
  })
}

export async function POST(request: Request) {
  const { openai_key, anthropic_key } = await request.json()
  if (openai_key) setSetting('openai_key', openai_key)
  if (anthropic_key) setSetting('anthropic_key', anthropic_key)
  return NextResponse.json({ ok: true })
}
