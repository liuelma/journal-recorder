import { NextResponse } from 'next/server'
import { getSetting, setSetting } from '@/lib/db'
import { DEFAULT_CATEGORIES, type CategoryConfig } from '@/lib/categories'

export async function GET() {
  const raw = getSetting('custom_categories')
  if (!raw) return NextResponse.json(DEFAULT_CATEGORIES)

  const overrides: CategoryConfig[] = JSON.parse(raw)

  // Merge overrides into defaults (label/emoji/color changes), then append purely custom ones
  const merged = DEFAULT_CATEGORIES.map(def => {
    const override = overrides.find(c => c.value === def.value)
    return override ? { ...def, label: override.label, emoji: override.emoji } : def
  })

  const customOnly = overrides.filter(c => !DEFAULT_CATEGORIES.find(d => d.value === c.value))
  return NextResponse.json([...merged, ...customOnly])
}

export async function POST(request: Request) {
  const categories: CategoryConfig[] = await request.json()
  setSetting('custom_categories', JSON.stringify(categories))
  return NextResponse.json({ ok: true })
}
