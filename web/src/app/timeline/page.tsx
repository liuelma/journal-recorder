'use client'
import { useEffect, useState, useCallback, useRef } from 'react'
import Link from 'next/link'
import type { EntryWithMeta } from '@/lib/types'
import { DEFAULT_CATEGORIES, type CategoryConfig } from '@/lib/categories'

function catMeta(cats: CategoryConfig[], val: string | null | undefined) {
  return cats.find(c => c.value === val) ?? null
}

// Keyword chip colors — cycling through a palette
const CHIP_COLORS = [
  { bg: 'bg-brand-100 text-brand-700 border-brand-200', dot: 'bg-brand-500' },
  { bg: 'bg-amber-100 text-amber-700 border-amber-200', dot: 'bg-amber-500' },
  { bg: 'bg-green-100 text-green-700 border-green-200', dot: 'bg-green-500' },
  { bg: 'bg-pink-100 text-pink-700 border-pink-200',    dot: 'bg-pink-500' },
  { bg: 'bg-purple-100 text-purple-700 border-purple-200', dot: 'bg-purple-500' },
  { bg: 'bg-teal-100 text-teal-700 border-teal-200',    dot: 'bg-teal-500' },
]

function getChipColor(idx: number) {
  return CHIP_COLORS[idx % CHIP_COLORS.length]
}

function matchKeywords(entry: EntryWithMeta, keywords: string[]): number[] {
  if (!keywords.length) return []
  const haystack = `${entry.title} ${(entry as any).raw_transcript ?? ''} ${entry.tags.map((t: any) => t.name).join(' ')}`.toLowerCase()
  return keywords.reduce<number[]>((acc, kw, i) => {
    if (kw && haystack.includes(kw.toLowerCase())) acc.push(i)
    return acc
  }, [])
}

function groupByMonth(entries: EntryWithMeta[]) {
  const groups: { label: string; entries: EntryWithMeta[] }[] = []
  let current: { label: string; entries: EntryWithMeta[] } | null = null
  for (const e of entries) {
    const label = new Date(e.created_at).toLocaleDateString('en-US', { month: 'long', year: 'numeric' })
    if (!current || current.label !== label) { current = { label, entries: [] }; groups.push(current) }
    current.entries.push(e)
  }
  return groups
}

export default function TimelinePage() {
  const [categories, setCategories] = useState<CategoryConfig[]>(DEFAULT_CATEGORIES)
  const [entries, setEntries] = useState<EntryWithMeta[]>([])
  const [loading, setLoading] = useState(true)
  const [category, setCategory] = useState<string>('')
  const [keywords, setKeywords] = useState<string[]>([])
  const [keywordInput, setKeywordInput] = useState('')
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc')
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    fetch('/api/categories').then(r => r.json()).then(setCategories)
  }, [])

  const load = useCallback(async (cat: string) => {
    setLoading(true)
    const sp = new URLSearchParams()
    if (cat) sp.set('category', cat)
    const res = await fetch(`/api/entries${sp.toString() ? '?' + sp.toString() : ''}`)
    const data: EntryWithMeta[] = await res.json()
    setEntries(data)
    setLoading(false)
  }, [])

  useEffect(() => {
    load(category)
  }, [category, load])

  function addKeyword() {
    const kw = keywordInput.trim()
    if (kw && !keywords.includes(kw)) setKeywords(prev => [...prev, kw])
    setKeywordInput('')
  }

  function removeKeyword(kw: string) {
    setKeywords(prev => prev.filter(k => k !== kw))
  }

  function handleKeywordKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Enter' || e.key === ',') { e.preventDefault(); addKeyword() }
    if (e.key === 'Backspace' && !keywordInput && keywords.length > 0) {
      setKeywords(prev => prev.slice(0, -1))
    }
  }

  // Filter by keywords (client-side), then sort
  const filtered = keywords.length > 0
    ? entries.filter(e => matchKeywords(e, keywords).length > 0)
    : entries

  const sorted = [...filtered].sort((a, b) =>
    sortDir === 'asc'
      ? a.created_at.localeCompare(b.created_at)
      : b.created_at.localeCompare(a.created_at)
  )

  const groups = groupByMonth(sorted)
  const activeCat = category ? catMeta(categories, category) : null

  return (
    <div className="max-w-2xl mx-auto px-4 py-8">
      <div className="flex items-center justify-between mb-1">
        <h1 className="text-2xl font-bold text-gray-900">Timeline</h1>
        {/* Sort toggle */}
        <button
          onClick={() => setSortDir(d => d === 'asc' ? 'desc' : 'asc')}
          className="flex items-center gap-1.5 text-xs font-medium text-ink-muted hover:text-ink transition-colors px-2.5 py-1.5 rounded-lg hover:bg-surface-2 border border-theme"
          title={sortDir === 'asc' ? 'Oldest first — click to reverse' : 'Newest first — click to reverse'}
        >
          {sortDir === 'asc' ? (
            <><ArrowUpIcon className="w-3.5 h-3.5" /> Oldest first</>
          ) : (
            <><ArrowDownIcon className="w-3.5 h-3.5" /> Newest first</>
          )}
        </button>
      </div>
      <p className="text-sm text-gray-400 mb-6">See how your thoughts evolved over time</p>

      <div className="space-y-3 mb-8">
        {/* Multi-keyword chip search */}
        <div
          className="flex flex-wrap items-center gap-1.5 min-h-[40px] px-3 py-2 rounded-xl border border-theme bg-surface focus-within:ring-2 focus-within:ring-brand-400 cursor-text"
          onClick={() => inputRef.current?.focus()}
        >
          <svg className="w-4 h-4 text-ink-subtle shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
          </svg>
          {keywords.map((kw, i) => {
            const chip = getChipColor(i)
            return (
              <span key={kw} className={`inline-flex items-center gap-1 text-xs font-medium px-2 py-0.5 rounded-full border ${chip.bg}`}>
                {kw}
                <button onClick={e => { e.stopPropagation(); removeKeyword(kw) }} className="hover:opacity-70 ml-0.5">×</button>
              </span>
            )
          })}
          <input
            ref={inputRef}
            className="flex-1 min-w-[120px] bg-transparent outline-none text-sm text-ink placeholder:text-ink-subtle"
            placeholder={keywords.length === 0 ? 'Search keywords… press Enter to add each' : 'Add another keyword…'}
            value={keywordInput}
            onChange={e => setKeywordInput(e.target.value)}
            onKeyDown={handleKeywordKeyDown}
          />
          {(keywords.length > 0 || keywordInput) && (
            <button
              onClick={e => { e.stopPropagation(); setKeywords([]); setKeywordInput('') }}
              className="text-ink-subtle hover:text-ink-muted text-xs ml-1"
            >
              Clear
            </button>
          )}
        </div>

        {/* Category pills */}
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => setCategory('')}
            className={`text-xs px-3 py-1.5 rounded-full border font-medium transition-colors ${!category ? 'bg-gray-900 text-white border-gray-900' : 'bg-white text-gray-600 border-gray-200 hover:border-gray-400'}`}
          >
            All themes
          </button>
          {categories.map(c => (
            <button
              key={c.value}
              onClick={() => setCategory(category === c.value ? '' : c.value)}
              className={`text-xs px-3 py-1.5 rounded-full border font-medium transition-colors ${category === c.value ? `${c.bg} ${c.color}` : 'bg-white text-gray-600 border-gray-200 hover:border-gray-400'}`}
            >
              {c.emoji} {c.label}
            </button>
          ))}
        </div>
      </div>

      {loading && (
        <div className="flex justify-center py-12">
          <div className="w-6 h-6 border-2 border-brand-500 border-t-transparent rounded-full animate-spin" />
        </div>
      )}

      {!loading && sorted.length === 0 && (
        <div className="text-center py-16 text-gray-400">
          <p className="text-4xl mb-3">🧵</p>
          <p className="font-medium">No entries found</p>
          <p className="text-sm mt-1">Try a different filter or keyword</p>
          {keywords.length > 0 && (
            <button onClick={() => setKeywords([])} className="mt-3 text-sm text-brand-600 hover:underline">
              Clear keywords
            </button>
          )}
        </div>
      )}

      {!loading && groups.map((group, gi) => (
        <div key={group.label}>
          <div className="flex items-center gap-3 mb-4 mt-2">
            <div className={`h-px flex-1 ${activeCat ? activeCat.line : 'bg-gray-200'}`} />
            <span className="text-xs font-semibold text-gray-500 uppercase tracking-wide shrink-0">{group.label}</span>
            <div className={`h-px flex-1 ${activeCat ? activeCat.line : 'bg-gray-200'}`} />
          </div>

          <div className="relative">
            {group.entries.length > 1 && (
              <div className={`absolute left-[15px] top-5 bottom-5 w-0.5 ${activeCat ? activeCat.line : 'bg-gray-200'}`} />
            )}

            <div className="space-y-4">
              {group.entries.map((entry, ei) => {
                const meta = catMeta(categories, entry.category)
                const isLast = gi === groups.length - 1 && ei === group.entries.length - 1
                const matchedKws = matchKeywords(entry, keywords)

                return (
                  <div key={entry.id} className="flex gap-4">
                    <div className="shrink-0 flex flex-col items-center" style={{ width: 32 }}>
                      <div className={`w-4 h-4 rounded-full ring-4 shrink-0 mt-1 ${meta ? meta.dot : 'bg-gray-300 ring-gray-100'}`} />
                      {!isLast && <div className={`w-0.5 flex-1 mt-1 ${activeCat ? activeCat.line : 'bg-gray-200'}`} />}
                    </div>

                    <div className="flex-1 pb-4">
                      <Link href={`/journal/${entry.id}`} className="block card p-4 hover:shadow-md transition-all group">
                        <div className="flex items-center justify-between gap-2 mb-2">
                          <span className="text-xs text-gray-400">
                            {new Date(entry.created_at).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })}
                            {' · '}
                            {new Date(entry.created_at).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}
                          </span>
                          {meta && (
                            <span className={`text-xs px-2 py-0.5 rounded-full border font-medium shrink-0 ${meta.bg} ${meta.color}`}>
                              {meta.emoji} {meta.label}
                            </span>
                          )}
                        </div>

                        <h3 className="font-semibold text-gray-900 mb-2 group-hover:text-brand-700 transition-colors">
                          {entry.title || 'Untitled'}
                        </h3>

                        {/* Matched keyword chips */}
                        {matchedKws.length > 0 && (
                          <div className="flex flex-wrap gap-1 mb-2">
                            {matchedKws.map(i => {
                              const chip = getChipColor(i)
                              return (
                                <span key={i} className={`text-xs px-1.5 py-0.5 rounded-full border font-medium ${chip.bg}`}>
                                  {keywords[i]}
                                </span>
                              )
                            })}
                          </div>
                        )}

                        {entry.tags.length > 0 && (
                          <div className="flex flex-wrap gap-1">
                            {entry.tags.slice(0, 5).map(t => (
                              <span key={t.id} className="text-xs bg-brand-50 text-brand-600 border border-brand-100 px-1.5 py-0.5 rounded-full">
                                #{t.name}
                              </span>
                            ))}
                          </div>
                        )}

                        {entry.language && entry.language !== 'English' && (
                          <p className="text-xs text-gray-400 mt-2">{entry.language}</p>
                        )}
                      </Link>
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        </div>
      ))}

      {!loading && sorted.length > 0 && (
        <div className="mt-8 text-center text-xs text-gray-400 border-t border-gray-100 pt-6">
          {sorted.length} {sorted.length === 1 ? 'entry' : 'entries'} ·{' '}
          {groups.length} {groups.length === 1 ? 'month' : 'months'}
          {category && ` · ${catMeta(categories, category)?.label}`}
          {keywords.length > 0 && ` · matching ${keywords.length === 1 ? '"' + keywords[0] + '"' : keywords.length + ' keywords'}`}
        </div>
      )}
    </div>
  )
}

function ArrowUpIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M3 4.5h14.25M3 9h9.75M3 13.5h9.75m4.5-4.5v12m0 0l-3.75-3.75M17.25 21L21 17.25" />
    </svg>
  )
}

function ArrowDownIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M3 4.5h14.25M3 9h9.75M3 13.5h5.25m5.25-.75v-6m0 0l3.75 3.75M18 6.75l-3.75 3.75" />
    </svg>
  )
}
