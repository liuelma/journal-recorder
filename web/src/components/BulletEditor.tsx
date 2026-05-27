'use client'
import { useState } from 'react'

interface Bullet { id?: string; content: string }

interface Props {
  bullets: Bullet[]
  onChange: (bullets: Bullet[]) => void
}

export default function BulletEditor({ bullets, onChange }: Props) {
  function update(i: number, value: string) {
    const next = bullets.map((b, idx) => idx === i ? { ...b, content: value } : b)
    onChange(next)
  }

  function remove(i: number) {
    onChange(bullets.filter((_, idx) => idx !== i))
  }

  function add() {
    onChange([...bullets, { content: '' }])
  }

  function move(i: number, dir: -1 | 1) {
    const next = [...bullets]
    const j = i + dir
    if (j < 0 || j >= next.length) return
    ;[next[i], next[j]] = [next[j], next[i]]
    onChange(next)
  }

  return (
    <div className="space-y-2">
      {bullets.map((b, i) => (
        <div key={i} className="flex items-start gap-2">
          <div className="flex flex-col gap-0.5 pt-2">
            <button onClick={() => move(i, -1)} disabled={i === 0} className="text-ink-subtle hover:text-ink-muted disabled:opacity-20 text-xs leading-none">▲</button>
            <button onClick={() => move(i, 1)} disabled={i === bullets.length - 1} className="text-ink-subtle hover:text-ink-muted disabled:opacity-20 text-xs leading-none">▼</button>
          </div>
          <span className="text-brand-400 mt-2.5">•</span>
          <textarea
            className="flex-1 input resize-none text-sm"
            rows={2}
            value={b.content}
            onChange={e => update(i, e.target.value)}
            placeholder="Bullet point…"
          />
          <button onClick={() => remove(i)} className="mt-2 text-ink-subtle hover:text-red-400 transition-colors">
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>
      ))}
      <button onClick={add} className="text-sm text-brand-600 hover:text-brand-700 font-medium flex items-center gap-1 mt-1">
        <span className="text-lg leading-none">+</span> Add point
      </button>
    </div>
  )
}
