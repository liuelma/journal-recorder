import { NextResponse } from 'next/server'
import { getSetting } from '@/lib/db'
import type { ProcessingResult } from '@/lib/types'

const SYSTEM_PROMPT = `You are a personal journal assistant. Given a raw audio transcript of someone's spoken thoughts, produce structured output in valid JSON only — no prose, no markdown fences, no extra keys.

Rules for bullet points:
- Identify SEMANTIC THEMES and KEY IDEAS, not verbal pauses or filler words
- Each bullet captures a complete, standalone thought
- Aim for 3–8 bullets depending on content density
- Write in first-person to match the speaker's voice
- Preserve emotional nuance and personal context
- Do NOT split on pauses — split on meaningful topic shifts

Rules for keywords:
- Extract 3–7 specific, meaningful keywords or short phrases
- Include people, places, emotions, topics, projects mentioned
- Use lowercase, no punctuation

Rules for title:
- A short, evocative phrase (5–8 words) capturing the essence of the entry
- Not a list of topics — a descriptive, human phrase

Rules for category — pick exactly ONE:
- "feelings": emotional processing, mood, mental health, personal struggles or joys
- "tasks": to-do items, action plans, goals, decisions to make
- "documentation": factual notes, information capture, meeting notes, instructions
- "reflection": thinking through a problem, lessons learned, analysis, opinions
- "memory": capturing an experience, event, or story
- "ideas": creative thoughts, brainstorming, new concepts, inspiration

Rules for language:
- Detect the primary language of the transcript
- Return the full English name (e.g. "English", "Mandarin Chinese", "Spanish", "French", "Japanese")

Rules for advice:
- Write 2–3 sentences of warm, resonant wisdom tailored to the emotional tone and theme of this entry
- If the mood is heavy, dark, anxious, sad, or struggling — lead with compassion and genuine encouragement first, then offer perspective
- If the mood is positive, curious, or energised — offer an insight or reflection that deepens the feeling
- You may weave in a short quote from a philosopher, writer, scientist, or historical figure if it fits naturally — attribute it (e.g. As Rumi wrote...)
- Write directly to the person in second person ("you"), warmly but not sappily
- Match the language of the transcript (write the advice in the same language the user spoke in)
- Do not mention the word "journal" or "entry"
- CRITICAL: Do NOT use double quotation marks (") inside any field value. Use curly quotes or language-native quote marks instead (e.g. 「」for Chinese, « » for French). The output must be parseable by JSON.parse.

Output format (strict JSON, nothing else):
{"title":"...","bullets":["...","..."],"keywords":["...","..."],"category":"...","language":"...","advice":"..."}`

export async function POST(request: Request) {
  const apiKey = getSetting('anthropic_key')
  if (!apiKey) {
    return NextResponse.json({ error: 'Anthropic API key not configured. Go to Settings.' }, { status: 400 })
  }

  const { transcript } = await request.json()
  if (!transcript?.trim()) {
    return NextResponse.json({ error: 'Empty transcript' }, { status: 400 })
  }

  const response = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'x-api-key': apiKey,
      'anthropic-version': '2023-06-01',
      'content-type': 'application/json',
    },
    body: JSON.stringify({
      model: 'claude-sonnet-4-6',
      max_tokens: 1024,
      system: SYSTEM_PROMPT,
      messages: [{ role: 'user', content: transcript }],
    }),
  })

  if (!response.ok) {
    const text = await response.text()
    return NextResponse.json({ error: `Claude error: ${text}` }, { status: response.status })
  }

  const data = await response.json()
  const rawText: string = data.content?.[0]?.text ?? ''

  // Strip markdown fences (Claude sometimes wraps output in ```json ... ```)
  const cleaned = rawText.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '').trim()

  let result: ProcessingResult
  try {
    result = JSON.parse(cleaned)
  } catch {
    return NextResponse.json({ error: `Failed to parse Claude response: ${cleaned}` }, { status: 500 })
  }

  return NextResponse.json(result)
}
