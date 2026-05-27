'use client'
import { use, useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import BulletEditor from '@/components/BulletEditor'
import { TagList } from '@/components/TagChip'
import type { FullEntry } from '@/lib/types'
import { MOOD_GROUPS } from '@/lib/moods'
import { DEFAULT_CATEGORIES, type CategoryConfig } from '@/lib/categories'

export default function EntryDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params)
  const router = useRouter()
  const [categories, setCategories] = useState<CategoryConfig[]>(DEFAULT_CATEGORIES)
  const [entry, setEntry] = useState<FullEntry | null>(null)
  const [loading, setLoading] = useState(true)
  const [editingTitle, setEditingTitle] = useState(false)
  const [titleDraft, setTitleDraft] = useState('')
  const [editingBullets, setEditingBullets] = useState(false)
  const [bulletDraft, setBulletDraft] = useState<{ id?: string; content: string }[]>([])
  const [inlineEditIdx, setInlineEditIdx] = useState<number | null>(null)
  const [inlineEditContent, setInlineEditContent] = useState('')
  const [saving, setSaving] = useState(false)
  const [uploadingMedia, setUploadingMedia] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [dayMoods, setDayMoods] = useState<string[]>([])
  const [editingTags, setEditingTags] = useState(false)
  const [tagInput, setTagInput] = useState('')
  const [editingMeta, setEditingMeta] = useState(false)
  const [notionSyncing, setNotionSyncing] = useState(false)
  const [notionConnected, setNotionConnected] = useState(false)
  const [categoryDraft, setCategoryDraft] = useState<string>('')
  const [languageDraft, setLanguageDraft] = useState('')
  const [retrying, setRetrying] = useState(false)
  const [customMoodInput, setCustomMoodInput] = useState('')
  const [customMoods, setCustomMoods] = useState<{ emoji: string; label: string }[]>([])
  const fileInputRef = useRef<HTMLInputElement>(null)

  function catMeta(val: string | null | undefined) {
    return categories.find(c => c.value === val) ?? null
  }

  async function load() {
    setLoading(true)
    const res = await fetch(`/api/entries/${id}`)
    if (res.ok) {
      const data: FullEntry = await res.json()
      setEntry(data)
      setBulletDraft(data.bullets.map(b => ({ id: b.id, content: b.content })))
      // Load mood for this entry's day
      const date = data.created_at.slice(0, 10)
      const moodRes = await fetch(`/api/moods?from=${date}&to=${date}`)
      if (moodRes.ok) {
        const moodData: Record<string, string[]> = await moodRes.json()
        setDayMoods(moodData[date] ?? [])
      }
    }
    setLoading(false)
  }

  useEffect(() => {
    load()
    fetch('/api/notion/connect').then(r => r.json()).then(d => setNotionConnected(d.connected))
    fetch('/api/categories').then(r => r.json()).then(setCategories)
    // Load custom moods from localStorage
    try {
      const stored = localStorage.getItem('custom_moods')
      if (stored) setCustomMoods(JSON.parse(stored))
    } catch { /* ignore */ }
  }, [id])

  async function toggleMood(emoji: string) {
    if (!entry) return
    const date = entry.created_at.slice(0, 10)
    const next = dayMoods.includes(emoji)
      ? dayMoods.filter(e => e !== emoji)
      : dayMoods.length >= 10 ? dayMoods : [...dayMoods, emoji]
    setDayMoods(next)
    await fetch('/api/moods', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ date, emojis: next }),
    })
  }

  async function saveTitle() {
    await fetch(`/api/entries/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: titleDraft }),
    })
    setEditingTitle(false)
    load()
  }

  async function saveBullets() {
    setSaving(true)
    await fetch(`/api/entries/${id}/bullets`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ bullets: bulletDraft }),
    })
    setSaving(false)
    setEditingBullets(false)
    load()
  }

  async function saveInlineBullet(idx: number) {
    if (!entry) return
    const updated = entry.bullets.map((b, i) => ({ id: b.id, content: i === idx ? inlineEditContent : b.content }))
    await fetch(`/api/entries/${id}/bullets`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ bullets: updated }),
    })
    setInlineEditIdx(null)
    load()
  }

  function addCustomMood(emoji: string) {
    if (!emoji.trim()) return
    const label = 'Custom'
    const next = [...customMoods, { emoji: emoji.trim(), label }]
    setCustomMoods(next)
    try { localStorage.setItem('custom_moods', JSON.stringify(next)) } catch { /* ignore */ }
    setCustomMoodInput('')
  }

  function removeCustomMood(emoji: string) {
    const next = customMoods.filter(m => m.emoji !== emoji)
    setCustomMoods(next)
    try { localStorage.setItem('custom_moods', JSON.stringify(next)) } catch { /* ignore */ }
  }

  async function retryProcessing() {
    if (!entry?.raw_transcript?.trim()) {
      alert('No transcript stored — please re-record your entry.')
      return
    }
    setRetrying(true)
    setEntry(e => e ? { ...e, is_processed: 'pending' as const, processing_error: null } : e)
    try {
      const processRes = await fetch('/api/process', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ transcript: entry.raw_transcript }),
      })
      if (!processRes.ok) {
        const { error } = await processRes.json()
        throw new Error(error)
      }
      const { title, bullets, keywords, category, language, advice } = await processRes.json()
      await fetch(`/api/entries/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'complete', title, raw_transcript: entry.raw_transcript, bullets, keywords, category, language, advice }),
      })
    } catch (err: any) {
      await fetch(`/api/entries/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'fail', error: err.message ?? 'Retry failed' }),
      })
    }
    setRetrying(false)
    load()
  }

  async function syncToNotion() {
    setNotionSyncing(true)
    const res = await fetch('/api/notion/sync', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ entryId: id }),
    })
    if (res.ok) load()
    setNotionSyncing(false)
  }

  async function saveMeta() {
    await fetch(`/api/entries/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ category: categoryDraft || null, language: languageDraft || null }),
    })
    setEditingMeta(false)
    load()
  }

  async function saveTags() {
    const tags = tagInput.split(',').map(t => t.trim()).filter(Boolean)
    await fetch(`/api/entries/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ tags }),
    })
    setEditingTags(false)
    load()
  }

  async function deleteEntry() {
    await fetch(`/api/entries/${id}`, { method: 'DELETE' })
    router.push('/journal')
  }

  async function uploadMedia(files: FileList | null) {
    if (!files || files.length === 0) return
    setUploadingMedia(true)
    for (const file of Array.from(files)) {
      const form = new FormData()
      form.append('file', file)
      await fetch(`/api/entries/${id}/media`, { method: 'POST', body: form })
    }
    setUploadingMedia(false)
    load()
  }

  async function deleteMedia(mediaId: string) {
    await fetch(`/api/entries/${id}/media?mediaId=${mediaId}`, { method: 'DELETE' })
    load()
  }

  if (loading) return (
    <div className="flex items-center justify-center min-h-screen">
      <div className="w-8 h-8 border-2 border-brand-500 border-t-transparent rounded-full animate-spin" />
    </div>
  )

  if (!entry) return (
    <div className="flex items-center justify-center min-h-screen text-ink-subtle">Entry not found.</div>
  )

  return (
    <div className="max-w-2xl mx-auto px-4 py-8">
      {/* Back + Notion */}
      <div className="flex items-center justify-between mb-6">
        <button onClick={() => router.push('/journal')} className="text-sm text-ink-subtle hover:text-ink-muted flex items-center gap-1">
          ← Back to Journal
        </button>
        {notionConnected && entry.is_processed === 'completed' && (
          <div className="flex items-center gap-2">
            {entry.notion_page_id && (
              <a
                href={`https://notion.so/${entry.notion_page_id.replace(/-/g, '')}`}
                target="_blank"
                rel="noopener noreferrer"
                className="text-xs text-ink-subtle hover:text-ink-muted flex items-center gap-1"
                title="Open in Notion"
              >
                <svg className="w-4 h-4" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M4.459 4.208c.746.606 1.026.56 2.428.466l13.215-.793c.28 0 .047-.28-.046-.326L17.86 1.968c-.42-.326-.981-.7-2.055-.607L3.01 2.295c-.466.046-.56.28-.374.466zm.793 3.08v13.904c0 .747.373 1.027 1.214.98l14.523-.84c.841-.046.935-.56.935-1.167V6.354c0-.606-.233-.933-.748-.887l-15.177.887c-.56.047-.747.327-.747.933zm14.337.745c.093.42 0 .84-.42.888l-.7.14v10.264c-.608.327-1.168.514-1.635.514-.748 0-.935-.234-1.495-.933l-4.577-7.186v6.952L12.21 19s0 .84-1.168.84l-3.222.186c-.093-.186 0-.653.327-.746l.84-.233V9.854L7.822 9.76c-.094-.42.14-1.026.793-1.073l3.456-.233 4.764 7.279v-6.44l-1.215-.139c-.093-.514.28-.887.747-.933zM1.936 1.035l13.31-.98c1.634-.14 2.055-.047 3.082.7l4.249 2.986c.Seven.513.7.56.7 2.055v13.31c0 1.167-.42 1.867-1.494 1.96l-15.458.934c-.793.047-1.167-.187-1.59-.793L1.076 17.19C.609 16.488.5 16.075.5 15.59V2.755c0-.98.42-1.634 1.436-1.72z"/>
                </svg>
                Open
              </a>
            )}
            <button
              onClick={syncToNotion}
              disabled={notionSyncing}
              className="text-xs btn-secondary py-1 px-2.5 flex items-center gap-1.5"
            >
              {notionSyncing ? (
                <span className="w-3 h-3 border-2 border-ink-subtle border-t-transparent rounded-full animate-spin" />
              ) : (
                <svg className="w-3 h-3" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M4.459 4.208c.746.606 1.026.56 2.428.466l13.215-.793c.28 0 .047-.28-.046-.326L17.86 1.968c-.42-.326-.981-.7-2.055-.607L3.01 2.295c-.466.046-.56.28-.374.466zm.793 3.08v13.904c0 .747.373 1.027 1.214.98l14.523-.84c.841-.046.935-.56.935-1.167V6.354c0-.606-.233-.933-.748-.887l-15.177.887c-.56.047-.747.327-.747.933zm14.337.745c.093.42 0 .84-.42.888l-.7.14v10.264c-.608.327-1.168.514-1.635.514-.748 0-.935-.234-1.495-.933l-4.577-7.186v6.952L12.21 19s0 .84-1.168.84l-3.222.186c-.093-.186 0-.653.327-.746l.84-.233V9.854L7.822 9.76c-.094-.42.14-1.026.793-1.073l3.456-.233 4.764 7.279v-6.44l-1.215-.139c-.093-.514.28-.887.747-.933z"/>
                </svg>
              )}
              {entry.notion_page_id ? 'Re-sync' : 'Sync to Notion'}
            </button>
          </div>
        )}
      </div>

      {/* Category + language badges */}
      {editingMeta ? (
        <div className="flex flex-col gap-3 mb-4 p-4 rounded-xl border border-theme bg-surface-2">
          <div>
            <label className="text-xs font-medium text-ink-muted block mb-1.5">Category</label>
            <div className="flex flex-wrap gap-2">
              {categories.map(cat => {
                return (
                  <button
                    key={cat.value}
                    onClick={() => setCategoryDraft(cat.value)}
                    className={`inline-flex items-center gap-1 text-xs font-medium px-2.5 py-1 rounded-full border transition-all ${
                      categoryDraft === cat.value ? `${cat.bg} ${cat.color} ring-2 ring-offset-1 ring-current` : 'bg-surface-1 border-theme text-ink-muted hover:border-theme-2'
                    }`}
                  >
                    {cat.emoji} {cat.label}
                  </button>
                )
              })}
              <button
                onClick={() => setCategoryDraft('')}
                className={`text-xs px-2.5 py-1 rounded-full border transition-all ${
                  categoryDraft === '' ? 'border-red-300 text-red-500 bg-red-50' : 'border-theme text-ink-subtle hover:border-theme-2'
                }`}
              >
                None
              </button>
            </div>
          </div>
          <div>
            <label className="text-xs font-medium text-ink-muted block mb-1.5">Language</label>
            <input
              className="input text-sm"
              placeholder="e.g. English, Mandarin Chinese, Spanish…"
              value={languageDraft}
              onChange={e => setLanguageDraft(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && saveMeta()}
            />
          </div>
          <div className="flex gap-2">
            <button onClick={saveMeta} className="btn-primary text-xs py-1 px-3">Save</button>
            <button onClick={() => setEditingMeta(false)} className="btn-secondary text-xs py-1 px-3">Cancel</button>
          </div>
        </div>
      ) : (
        <div className="flex items-center gap-2 flex-wrap mb-3">
          {entry.category && (() => {
            const m = catMeta(entry.category)
            return m ? (
              <span className={`inline-flex items-center gap-1 text-xs font-medium px-2.5 py-1 rounded-full border ${m.bg} ${m.color}`}>
                {m.emoji} {m.label}
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 text-xs font-medium px-2.5 py-1 rounded-full border bg-surface-2 border-theme text-ink-muted">
                {entry.category}
              </span>
            )
          })()}
          {entry.language && (
            <span className="text-xs text-ink-muted bg-surface-2 border border-theme px-2.5 py-1 rounded-full">
              {entry.language}
            </span>
          )}
          <button
            onClick={() => { setCategoryDraft(entry.category ?? ''); setLanguageDraft(entry.language ?? ''); setEditingMeta(true) }}
            className="text-xs text-ink-subtle hover:text-ink-muted transition-colors"
            title="Edit category & language"
          >
            ✎
          </button>
        </div>
      )}

      {/* Title */}
      <div className="mb-2">
        {editingTitle ? (
          <div className="flex gap-2">
            <input
              className="input text-xl font-bold flex-1"
              value={titleDraft}
              onChange={e => setTitleDraft(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && saveTitle()}
              autoFocus
            />
            <button onClick={saveTitle} className="btn-primary text-sm">Save</button>
            <button onClick={() => setEditingTitle(false)} className="btn-secondary text-sm">Cancel</button>
          </div>
        ) : (
          <div className="flex items-start gap-2">
            <h1 className="text-2xl font-bold text-ink flex-1">{entry.title || 'Untitled'}</h1>
            <button onClick={() => { setTitleDraft(entry.title); setEditingTitle(true) }}
              className="text-ink-subtle hover:text-ink-muted mt-1">
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" />
              </svg>
            </button>
          </div>
        )}
      </div>

      {/* Meta */}
      <p className="text-sm text-ink-subtle mb-4">
        {new Date(entry.created_at).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
        {entry.audio_duration && ` · ${Math.floor(entry.audio_duration / 60)}:${String(entry.audio_duration % 60 | 0).padStart(2, '0')} recording`}
      </p>

      {/* Audio player */}
      {entry.audio_file_path && (() => {
        const audioFilename = entry.audio_file_path.replace(/^uploads[\\/]/, '')
        return (
          <div className="mb-5">
            <audio
              controls
              src={`/api/audio/${audioFilename}`}
              className="w-full h-10 rounded-xl"
              preload="metadata"
            />
          </div>
        )
      })()}

      {/* Tags */}
      <div className="mb-6">
        {editingTags ? (
          <div className="flex items-center gap-2 flex-wrap">
            <input
              autoFocus
              className="input text-sm flex-1 min-w-0"
              placeholder="Add tags, comma-separated…"
              value={tagInput}
              onChange={e => setTagInput(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && saveTags()}
            />
            <button onClick={saveTags} className="btn-primary text-xs py-1 px-3">Save</button>
            <button onClick={() => setEditingTags(false)} className="btn-secondary text-xs py-1 px-3">Cancel</button>
          </div>
        ) : (
          <div className="flex items-center gap-2 flex-wrap">
            {entry.tags.length > 0 && <TagList tags={entry.tags} />}
            <button
              onClick={() => { setTagInput(entry.tags.map(t => t.name).join(', ')); setEditingTags(true) }}
              className="text-xs text-ink-subtle hover:text-ink-muted border border-dashed border-theme rounded-full px-2.5 py-1 transition-colors"
            >
              {entry.tags.length === 0 ? '+ Add tags' : '✎ Edit tags'}
            </button>
          </div>
        )}
      </div>

      {/* Failed state */}
      {entry.is_processed === 'failed' && (
        <div className="card p-4 border-orange-100 bg-orange-50 mb-6">
          <p className="text-orange-700 font-medium text-sm">Processing failed</p>
          {entry.processing_error && <p className="text-orange-600 text-xs mt-1">{entry.processing_error}</p>}
          <button onClick={retryProcessing} disabled={retrying} className="btn-primary text-xs mt-3 bg-orange-500 hover:bg-orange-600 flex items-center gap-2">
            {retrying && <span className="w-3 h-3 border-2 border-white border-t-transparent rounded-full animate-spin" />}
            {retrying ? 'Retrying…' : 'Retry'}
          </button>
        </div>
      )}

      {/* Summary / Bullets */}
      <div className="card p-5 mb-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-semibold text-ink">Summary</h2>
          {!editingBullets ? (
            <button onClick={() => setEditingBullets(true)} className="text-xs text-brand-600 hover:text-brand-700 font-medium">Edit</button>
          ) : (
            <div className="flex gap-2">
              <button onClick={saveBullets} disabled={saving} className="btn-primary text-xs py-1 px-3">{saving ? 'Saving…' : 'Save'}</button>
              <button onClick={() => { setEditingBullets(false); setBulletDraft(entry.bullets.map(b => ({ id: b.id, content: b.content }))) }} className="btn-secondary text-xs py-1 px-3">Cancel</button>
            </div>
          )}
        </div>

        {editingBullets ? (
          <BulletEditor bullets={bulletDraft} onChange={setBulletDraft} />
        ) : (
          <ul className="space-y-3">
            {entry.bullets.map((b, idx) => (
              <li key={b.id} className="flex items-start gap-3 group">
                <span className="text-brand-400 mt-0.5 shrink-0">•</span>
                {inlineEditIdx === idx ? (
                  <div className="flex-1 flex flex-col gap-2">
                    <textarea
                      autoFocus
                      className="input text-sm resize-none"
                      rows={2}
                      value={inlineEditContent}
                      onChange={e => setInlineEditContent(e.target.value)}
                      onKeyDown={e => { if (e.key === 'Escape') setInlineEditIdx(null) }}
                    />
                    <div className="flex gap-2">
                      <button onClick={() => saveInlineBullet(idx)} className="btn-primary text-xs py-1 px-3">Save</button>
                      <button onClick={() => setInlineEditIdx(null)} className="btn-secondary text-xs py-1 px-3">Cancel</button>
                    </div>
                  </div>
                ) : (
                  <div className="flex-1 flex items-start gap-2 min-w-0">
                    <span className="text-ink-muted text-sm leading-relaxed flex-1">{b.content}</span>
                    <button
                      onClick={() => { setInlineEditIdx(idx); setInlineEditContent(b.content) }}
                      className="shrink-0 opacity-0 group-hover:opacity-100 transition-opacity text-ink-subtle hover:text-ink-muted mt-0.5"
                      title="Edit this bullet"
                    >
                      <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" />
                      </svg>
                    </button>
                  </div>
                )}
              </li>
            ))}
            {entry.bullets.length === 0 && entry.is_processed === 'pending' && (
              <li className="text-ink-subtle text-sm flex items-center gap-2">
                <div className="w-4 h-4 border-2 border-brand-400 border-t-transparent rounded-full animate-spin" />
                Generating summary…
              </li>
            )}
          </ul>
        )}
      </div>

      {/* AI Wisdom */}
      {entry.advice && (
        <div className="card p-5 mb-6 bg-gradient-to-br from-amber-50 to-orange-50 border-amber-100">
          <div className="flex items-center gap-2 mb-3">
            <span className="text-lg">✦</span>
            <h2 className="font-semibold text-amber-900 text-sm">A thought for you</h2>
          </div>
          <p className="text-sm text-amber-800 leading-relaxed italic">{entry.advice}</p>
        </div>
      )}

      {/* Mood for the day */}
      <div className="card p-5 mb-6">
        <div className="flex items-center justify-between mb-3">
          <div>
            <h2 className="font-semibold text-ink text-sm">How are you feeling today?</h2>
            <p className="text-xs text-ink-subtle mt-0.5">
              {new Date(entry.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} · up to 10 moods
            </p>
          </div>
          {dayMoods.length > 0 && (
            <button
              onClick={() => {
                const date = entry.created_at.slice(0, 10)
                setDayMoods([])
                fetch('/api/moods', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ date, emojis: [] }) })
              }}
              className="text-xs text-ink-subtle hover:text-red-400 transition-colors"
            >
              Clear
            </button>
          )}
        </div>

        {/* Selected moods preview */}
        {dayMoods.length > 0 && (
          <div className="flex flex-wrap gap-1.5 mb-3 p-2.5 rounded-xl" style={{ backgroundColor: 'var(--surface-2)' }}>
            {dayMoods.map((em, i) => (
              <span key={i} className="text-xl">{em}</span>
            ))}
            <span className="text-xs text-ink-subtle self-center ml-auto">{dayMoods.length}/10</span>
          </div>
        )}

        {/* Grouped emoji picker */}
        <div className="space-y-3">
          {/* Custom emojis row (if any) */}
          {customMoods.length > 0 && (
            <div>
              <p className="text-[10px] font-semibold text-ink-subtle uppercase tracking-wide mb-1.5">Custom</p>
              <div className="flex flex-wrap gap-2">
                {customMoods.map(m => {
                  const active = dayMoods.includes(m.emoji)
                  const atMax = dayMoods.length >= 10 && !active
                  return (
                    <div key={m.emoji} className="relative group/custom">
                      <button
                        title={m.label}
                        disabled={atMax}
                        onClick={() => toggleMood(m.emoji)}
                        className={`flex flex-col items-center gap-0.5 px-2 py-1.5 rounded-xl transition-all text-center ${active ? 'scale-110' : atMax ? 'opacity-25 cursor-not-allowed' : 'opacity-60 hover:opacity-100 hover:scale-105'}`}
                        style={active ? { backgroundColor: 'var(--accent-light)', outline: '2px solid var(--accent)', outlineOffset: '1px' } : {}}
                      >
                        <span className="text-2xl leading-none">{m.emoji}</span>
                      </button>
                      <button
                        onClick={() => removeCustomMood(m.emoji)}
                        className="absolute -top-1 -right-1 w-3.5 h-3.5 bg-red-400 text-white rounded-full text-[8px] hidden group-hover/custom:flex items-center justify-center"
                        title="Remove"
                      >×</button>
                    </div>
                  )
                })}
              </div>
            </div>
          )}

          {/* Standard grouped emojis */}
          {MOOD_GROUPS.map(group => (
            <div key={group.group}>
              <p className="text-[10px] font-semibold text-ink-subtle uppercase tracking-wide mb-1.5">{group.group}</p>
              <div className="flex flex-wrap gap-1.5">
                {group.emojis.map(m => {
                  const active = dayMoods.includes(m.emoji)
                  const atMax = dayMoods.length >= 10 && !active
                  return (
                    <button
                      key={m.emoji}
                      title={m.label}
                      disabled={atMax}
                      onClick={() => toggleMood(m.emoji)}
                      className={`flex flex-col items-center gap-0.5 px-1.5 py-1 rounded-xl transition-all text-center ${active ? 'scale-110' : atMax ? 'opacity-25 cursor-not-allowed' : 'opacity-60 hover:opacity-100 hover:scale-105'}`}
                      style={active ? { backgroundColor: 'var(--accent-light)', outline: '2px solid var(--accent)', outlineOffset: '1px' } : {}}
                    >
                      <span className="text-xl leading-none">{m.emoji}</span>
                      <span className="text-[9px] text-ink-subtle leading-none max-w-[40px] truncate">{m.label}</span>
                    </button>
                  )
                })}
              </div>
            </div>
          ))}

          {/* Add custom emoji */}
          <div className="flex items-center gap-2 pt-1 border-t border-theme">
            <span className="text-xs text-ink-subtle">Add your own:</span>
            <input
              className="input text-sm w-16 text-center px-2"
              placeholder="😀"
              value={customMoodInput}
              onChange={e => setCustomMoodInput(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && addCustomMood(customMoodInput)}
              maxLength={4}
            />
            <button
              onClick={() => addCustomMood(customMoodInput)}
              disabled={!customMoodInput.trim()}
              className="btn-secondary text-xs py-1 px-2"
            >
              Add
            </button>
            <span className="text-xs text-ink-subtle ml-auto">Tip: paste any emoji, symbol, or kaomoji</span>
          </div>
        </div>
      </div>

      {/* Raw transcript (collapsible) */}
      {entry.raw_transcript && (
        <details className="card p-4 mb-6">
          <summary className="text-sm font-medium text-ink-muted cursor-pointer select-none">Raw transcript</summary>
          <p className="mt-3 text-sm text-ink-muted leading-relaxed whitespace-pre-wrap">{entry.raw_transcript}</p>
        </details>
      )}

      {/* Media */}
      <div className="mb-6">
        <div className="flex items-center justify-between mb-3">
          <h2 className="font-semibold text-ink">Photos & Videos</h2>
          <button
            onClick={() => fileInputRef.current?.click()}
            disabled={uploadingMedia}
            className="btn-secondary text-xs py-1 px-3 flex items-center gap-1"
          >
            {uploadingMedia ? (
              <><span className="w-3 h-3 border-2 border-ink-subtle border-t-transparent rounded-full animate-spin" /> Uploading…</>
            ) : (
              <><svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" /></svg> Add</>
            )}
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*,video/*"
            multiple
            className="hidden"
            onChange={e => uploadMedia(e.target.files)}
          />
        </div>

        {entry.media.length === 0 ? (
          <button
            onClick={() => fileInputRef.current?.click()}
            className="w-full border-2 border-dashed border-theme rounded-xl py-8 text-sm text-ink-subtle hover:border-theme-2 hover:text-ink-muted transition-colors flex flex-col items-center gap-2"
          >
            <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
            </svg>
            Add photos or videos to capture the vibe
          </button>
        ) : (
          <div className="grid grid-cols-3 gap-2">
            {entry.media.map(m => (
              <div key={m.id} className="group relative aspect-square rounded-xl overflow-hidden bg-surface-2">
                {m.media_type === 'image' ? (
                  <img src={`/api/media/${m.filename}`} alt="" className="w-full h-full object-cover" />
                ) : (
                  <video
                    src={`/api/media/${m.filename}`}
                    className="w-full h-full object-cover"
                    muted playsInline
                    onMouseEnter={e => (e.currentTarget as HTMLVideoElement).play()}
                    onMouseLeave={e => { const v = e.currentTarget as HTMLVideoElement; v.pause(); v.currentTime = 0 }}
                  />
                )}
                <button
                  onClick={() => deleteMedia(m.id)}
                  className="absolute top-1.5 right-1.5 opacity-0 group-hover:opacity-100 transition-opacity bg-black/50 rounded-full p-1 text-white"
                >
                  <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
                {m.media_type === 'video' && (
                  <div className="absolute bottom-1.5 left-1.5 bg-black/50 rounded px-1 py-0.5">
                    <svg className="w-3 h-3 text-white" fill="currentColor" viewBox="0 0 24 24">
                      <path d="M8 5v14l11-7z" />
                    </svg>
                  </div>
                )}
              </div>
            ))}
            <button
              onClick={() => fileInputRef.current?.click()}
              className="aspect-square rounded-xl border-2 border-dashed border-theme flex items-center justify-center text-ink-subtle hover:border-theme-2 hover:text-ink-muted transition-colors"
            >
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
              </svg>
            </button>
          </div>
        )}
      </div>

      {/* Delete */}
      {confirmDelete ? (
        <div className="flex items-center gap-3">
          <span className="text-sm text-ink-muted">Delete this entry?</span>
          <button onClick={deleteEntry} className="text-sm text-red-500 font-semibold hover:text-red-600">Yes, delete</button>
          <button onClick={() => setConfirmDelete(false)} className="text-sm text-ink-subtle hover:text-ink-muted">Cancel</button>
        </div>
      ) : (
        <button onClick={() => setConfirmDelete(true)} className="text-sm text-ink-subtle hover:text-red-500 font-medium transition-colors">
          Delete entry
        </button>
      )}
    </div>
  )
}
