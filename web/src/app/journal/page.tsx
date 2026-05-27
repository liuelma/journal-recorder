'use client'
import { useEffect, useState, useCallback, useRef } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import type { EntryWithMeta, LookbackHistoryItem } from '@/lib/types'
import { MOOD_EMOJIS } from '@/lib/moods'
import { DEFAULT_CATEGORIES, type CategoryConfig } from '@/lib/categories'

type ViewMode = 'grid' | 'calendar' | 'timeline' | 'lookback'
type LbPeriod = 'month' | '3months' | '6months' | 'all'

function catMetaFrom(cats: CategoryConfig[], val: string | null | undefined) {
  return cats.find(c => c.value === val) ?? null
}

// ─── Calendar helpers ─────────────────────────────────────────────────────────

const MONTHS = ['January','February','March','April','May','June','July','August','September','October','November','December']
const WEEKDAYS = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat']

function daysInMonth(y: number, m: number) { return new Date(y, m + 1, 0).getDate() }
function firstDayOfMonth(y: number, m: number) { return new Date(y, m, 1).getDay() }
function isoDate(y: number, m: number, d: number) {
  return `${y}-${String(m + 1).padStart(2,'0')}-${String(d).padStart(2,'0')}`
}
function todayKey() { return new Date().toISOString().slice(0,10) }

// Group entries by date key
function byDayMap(entries: EntryWithMeta[]) {
  return entries.reduce<Record<string, EntryWithMeta[]>>((acc, e) => {
    const k = e.created_at.slice(0,10)
    ;(acc[k] ??= []).push(e)
    return acc
  }, {})
}

// Group entries by month label (chronological)
function byMonthGroups(entries: EntryWithMeta[]) {
  const sorted = [...entries].sort((a,b) => a.created_at.localeCompare(b.created_at))
  const groups: { label: string; entries: EntryWithMeta[] }[] = []
  let cur: typeof groups[0] | null = null
  for (const e of sorted) {
    const label = new Date(e.created_at).toLocaleDateString('en-US', { month: 'long', year: 'numeric' })
    if (!cur || cur.label !== label) { cur = { label, entries: [] }; groups.push(cur) }
    cur.entries.push(e)
  }
  return groups
}

// ─── Grid card ────────────────────────────────────────────────────────────────

function EntryCard({
  entry, categories, notionConnected, onDelete, onSync,
}: {
  entry: EntryWithMeta
  categories: CategoryConfig[]
  notionConnected: boolean
  onDelete: () => void
  onSync: () => void
}) {
  const cat = catMetaFrom(categories, entry.category)
  const coverMedia = (entry as any).cover_media as { filename: string; media_type: string } | null
  const [confirming, setConfirming] = useState(false)
  const [syncing, setSyncing] = useState(false)

  async function handleSync(e: React.MouseEvent) {
    e.preventDefault()
    setSyncing(true)
    await onSync()
    setSyncing(false)
  }

  return (
    <div className="group relative bg-surface rounded-2xl border border-theme shadow-sm hover:shadow-md transition-all overflow-hidden flex flex-col">
      {coverMedia ? (
        <div className="relative w-full aspect-video bg-surface-2 overflow-hidden">
          {coverMedia.media_type === 'image'
            ? <img src={`/api/media/${coverMedia.filename}`} alt="" className="w-full h-full object-cover" />
            : <video src={`/api/media/${coverMedia.filename}`} className="w-full h-full object-cover" muted playsInline
                onMouseEnter={e => (e.currentTarget as HTMLVideoElement).play()}
                onMouseLeave={e => { const v = e.currentTarget as HTMLVideoElement; v.pause(); v.currentTime = 0 }} />
          }
        </div>
      ) : (
        <div className={`w-full h-1.5 ${cat ? cat.gradient : 'bg-gradient-to-r from-surface-2 to-surface-2'}`} />
      )}

      <Link href={`/journal/${entry.id}`} className="flex-1 flex flex-col p-4 gap-2">
        <div className="flex items-center gap-2 flex-wrap">
          {cat && (
            <span className={`inline-flex items-center gap-1 text-xs font-medium px-2 py-0.5 rounded-full border ${cat.bg} ${cat.color}`}>
              {cat.emoji} {cat.label}
            </span>
          )}
          {entry.language && entry.language !== 'English' && (
            <span className="text-xs text-ink-subtle bg-surface-2 border border-theme px-2 py-0.5 rounded-full">{entry.language}</span>
          )}
          {entry.is_processed === 'pending' && <span className="w-3.5 h-3.5 border-2 border-brand-400 border-t-transparent rounded-full animate-spin" />}
          {entry.is_processed === 'failed' && <span className="text-xs text-orange-500 font-medium">Failed</span>}
        </div>
        <h2 className="font-semibold text-ink leading-snug line-clamp-2">{entry.title || 'Processing…'}</h2>
        <p className="text-xs text-ink-subtle mt-auto">
          {new Date(entry.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
          {entry.audio_duration != null && <> · {Math.floor(entry.audio_duration/60)}:{String(entry.audio_duration%60|0).padStart(2,'0')}</>}
        </p>
        {entry.tags.length > 0 && (
          <div className="flex flex-wrap gap-1 mt-1">
            {entry.tags.slice(0,4).map(t => (
              <span key={t.id} className="text-xs bg-brand-50 text-brand-700 border border-brand-100 px-1.5 py-0.5 rounded-full">#{t.name}</span>
            ))}
            {entry.tags.length > 4 && <span className="text-xs text-ink-subtle">+{entry.tags.length-4}</span>}
          </div>
        )}
      </Link>

      {/* Card action bar */}
      <div className="px-4 pb-3 flex items-center justify-between gap-2">
        {/* Notion sync */}
        {notionConnected && entry.is_processed === 'completed' && (
          <button
            onClick={handleSync}
            disabled={syncing}
            className="flex items-center gap-1 text-xs text-ink-subtle hover:text-ink-muted transition-colors opacity-0 group-hover:opacity-100"
            title={entry.notion_page_id ? 'Re-sync to Notion' : 'Sync to Notion'}
          >
            {syncing ? (
              <span className="w-3 h-3 border border-ink-subtle border-t-transparent rounded-full animate-spin" />
            ) : (
              <NotionIcon className="w-3.5 h-3.5" />
            )}
            {entry.notion_page_id ? 'Re-sync' : 'Notion'}
          </button>
        )}
        <div className="flex-1" />
        {/* Delete */}
        {confirming ? (
          <div className="flex items-center gap-2">
            <span className="text-xs text-ink-subtle">Delete?</span>
            <button onClick={e => { e.preventDefault(); onDelete() }} className="text-xs text-red-500 font-semibold">Yes</button>
            <button onClick={e => { e.preventDefault(); setConfirming(false) }} className="text-xs text-ink-subtle">No</button>
          </div>
        ) : (
          <button
            onClick={e => { e.preventDefault(); setConfirming(true) }}
            className="text-xs text-ink-subtle hover:text-red-500 transition-colors opacity-0 group-hover:opacity-100"
          >
            Delete
          </button>
        )}
      </div>
    </div>
  )
}

// ─── Main page ────────────────────────────────────────────────────────────────

export default function JournalPage() {
  const router = useRouter()
  const [view, setView] = useState<ViewMode>('grid')
  const [categories, setCategories] = useState<CategoryConfig[]>(DEFAULT_CATEGORIES)
  const [notionConnected, setNotionConnected] = useState(false)
  const [entries, setEntries] = useState<EntryWithMeta[]>([])
  const [loading, setLoading] = useState(true)

  function catMeta(val: string | null | undefined) { return catMetaFrom(categories, val) }

  // Shared filters
  const [query, setQuery]       = useState('')
  const [category, setCategory] = useState<string>('')
  const [language, setLanguage] = useState('')
  const [fromDate, setFromDate] = useState('')
  const [toDate, setToDate]     = useState('')
  const [showFilters, setShowFilters] = useState(false)
  const [languages, setLanguages] = useState<string[]>([])

  // Look Back state
  const [lbFocusType, setLbFocusType] = useState<'category'|'tag'>('category')
  const [lbCategory, setLbCategory]   = useState<string>('')
  const [lbPeriod, setLbPeriod]       = useState<LbPeriod>('3months')
  const [lbAnalysis, setLbAnalysis]   = useState('')
  const [lbEntries, setLbEntries]     = useState<EntryWithMeta[]>([])
  const [lbLoading, setLbLoading]     = useState(false)
  const [lbError, setLbError]         = useState('')
  const [lbGenerated, setLbGenerated] = useState(false)
  const [clusters, setClusters]       = useState<{ name: string; tags: string[]; entryCount: number }[]>([])
  const [clustersLoading, setClustersLoading] = useState(false)
  const [selectedCluster, setSelectedCluster] = useState<{ name: string; tags: string[] } | null>(null)

  // Look Back history
  const [lbHistory, setLbHistory]               = useState<LookbackHistoryItem[]>([])
  const [expandedHistoryId, setExpandedHistoryId] = useState<string | null>(null)

  // Calendar state
  const today = new Date()
  const [calYear, setCalYear]   = useState(today.getFullYear())
  const [calMonth, setCalMonth] = useState(today.getMonth())
  const [selectedDay, setSelectedDay] = useState<string | null>(todayKey())
  const [moods, setMoods] = useState<Record<string, string[]>>({})

  const debounceRef = useRef<ReturnType<typeof setTimeout>>()

  // Load categories and Notion status once
  useEffect(() => {
    fetch('/api/categories').then(r => r.json()).then(setCategories)
    fetch('/api/notion/connect').then(r => r.json()).then(d => setNotionConnected(d.connected))
  }, [])

  const load = useCallback(async (params: { q?:string; category?:string; language?:string; from?:string; to?:string } = {}) => {
    setLoading(true)
    const sp = new URLSearchParams()
    if (params.q)        sp.set('q', params.q)
    if (params.category) sp.set('category', params.category)
    if (params.language) sp.set('language', params.language)
    if (params.from)     sp.set('from', params.from)
    if (params.to)       sp.set('to', params.to)
    const res = await fetch(`/api/entries${sp.toString() ? '?'+sp : ''}`)
    const data: EntryWithMeta[] = await res.json()
    setEntries(data)
    if (!params.category && !params.language && !params.from && !params.to && !params.q) {
      setLanguages(Array.from(new Set(data.map((e:any)=>e.language).filter(Boolean))) as string[])
    }
    setLoading(false)
  }, [])

  // Load entries + moods for calendar month
  const loadCalendar = useCallback(async (y: number, m: number) => {
    setLoading(true)
    const from = `${y}-${String(m+1).padStart(2,'0')}-01`
    const to   = `${y}-${String(m+1).padStart(2,'0')}-${String(daysInMonth(y,m)).padStart(2,'0')}`
    const [entriesRes, moodsRes] = await Promise.all([
      fetch(`/api/entries?from=${from}&to=${to}`),
      fetch(`/api/moods?from=${from}&to=${to}`),
    ])
    setEntries(await entriesRes.json())
    setMoods(await moodsRes.json())
    setLoading(false)
  }, [])

  async function saveMood(date: string, emojis: string[]) {
    setMoods(prev => ({ ...prev, [date]: emojis }))
    await fetch('/api/moods', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ date, emojis }),
    })
  }

  function toggleMoodEmoji(date: string, emoji: string) {
    const current = moods[date] ?? []
    const next = current.includes(emoji)
      ? current.filter(e => e !== emoji)
      : current.length >= 10 ? current : [...current, emoji]
    saveMood(date, next)
  }

  useEffect(() => {
    if (view === 'calendar') {
      loadCalendar(calYear, calMonth)
    } else if (view === 'lookback') {
      load({}).then(() => {})
      fetch('/api/lookback-history').then(r => r.json()).then(setLbHistory)
    } else {
      clearTimeout(debounceRef.current)
      debounceRef.current = setTimeout(() => {
        load({ q: query||undefined, category: category||undefined, language: language||undefined, from: fromDate||undefined, to: toDate||undefined })
      }, query ? 300 : 0)
    }
    return () => clearTimeout(debounceRef.current)
  }, [view, query, category, language, fromDate, toDate, calYear, calMonth, load, loadCalendar])

  // Load tag clusters when switching to tag mode in lookback
  useEffect(() => {
    if (view !== 'lookback' || lbFocusType !== 'tag') return
    setClustersLoading(true)
    fetch('/api/tags/cluster')
      .then(r => r.json())
      .then(data => { setClusters(data.clusters ?? []); setClustersLoading(false) })
      .catch(() => setClustersLoading(false))
  }, [view, lbFocusType])

  async function deleteEntry(id: string) {
    await fetch(`/api/entries/${id}`, { method: 'DELETE' })
    setEntries(e => e.filter(x => x.id !== id))
  }

  async function syncEntry(entryId: string) {
    await fetch('/api/notion/sync', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ entryId }),
    })
    const sp = new URLSearchParams()
    if (query) sp.set('q', query)
    if (category) sp.set('category', category)
    if (language) sp.set('language', language)
    if (fromDate) sp.set('from', fromDate)
    if (toDate) sp.set('to', toDate)
    const updated: EntryWithMeta[] = await fetch(`/api/entries${sp.toString() ? '?'+sp : ''}`).then(r => r.json())
    setEntries(updated)
  }

  const hasFilters = !!(category || language || fromDate || toDate)
  const clearFilters = () => { setCategory(''); setLanguage(''); setFromDate(''); setToDate('') }

  // ── Calendar prev/next ──
  function prevMonth() { if (calMonth===0){setCalYear(y=>y-1);setCalMonth(11)}else setCalMonth(m=>m-1); setSelectedDay(null) }
  function nextMonth() { if (calMonth===11){setCalYear(y=>y+1);setCalMonth(0)}else setCalMonth(m=>m+1); setSelectedDay(null) }

  const dayMap = byDayMap(entries)
  const selectedEntries = selectedDay ? (dayMap[selectedDay]??[]) : []
  const monthGroups = byMonthGroups(entries)
  const activeCat = category ? catMeta(category) : null

  return (
    <div className="max-w-5xl mx-auto px-4 py-8">

      {/* ── Header ── */}
      <div className="flex items-center justify-between mb-5">
        <h1 className="text-2xl font-bold text-ink">Journal</h1>
        {/* View switcher */}
        <div className="flex items-center bg-surface-2 rounded-xl p-1 gap-0.5">
          {([
            { mode: 'grid',     label: 'Grid',      icon: GridIcon },
            { mode: 'calendar', label: 'Calendar',  icon: CalendarIcon },
            { mode: 'timeline', label: 'Timeline',  icon: TimelineIcon },
            { mode: 'lookback', label: 'Look Back', icon: LookBackIcon },
          ] as { mode: ViewMode; label: string; icon: React.FC<{className?:string}> }[]).map(({ mode, label, icon: Icon }) => (
            <button key={mode} onClick={() => setView(mode)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${view===mode ? 'bg-surface shadow-sm text-ink' : 'text-ink-muted hover:text-ink'}`}>
              <Icon className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* ── Search + filter bar (grid & timeline only) ── */}
      {view !== 'calendar' && view !== 'lookback' && (
        <div className="flex gap-2 mb-3">
          <div className="relative flex-1">
            <svg className="absolute left-3 top-2.5 w-4 h-4 text-ink-subtle" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
            <input className="input pl-9" placeholder="Search entries…" value={query} onChange={e=>setQuery(e.target.value)} />
          </div>
          <button onClick={()=>setShowFilters(v=>!v)}
            className={`btn-secondary flex items-center gap-1.5 text-sm px-3 ${showFilters||hasFilters?'border-brand-400 text-brand-600':''}`}>
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 4a1 1 0 011-1h16a1 1 0 011 1v2a1 1 0 01-.293.707L13 13.414V19a1 1 0 01-.553.894l-4 2A1 1 0 017 21v-7.586L3.293 6.707A1 1 0 013 6V4z" />
            </svg>
            Filter
            {hasFilters && <span className="w-2 h-2 rounded-full bg-brand-500" />}
          </button>
        </div>
      )}

      {showFilters && view !== 'calendar' && view !== 'lookback' && (
        <div className="bg-surface border border-theme rounded-xl p-4 mb-4 shadow-sm space-y-4">
          <div>
            <p className="text-xs font-medium text-ink-muted mb-2">Category</p>
            <div className="flex flex-wrap gap-2">
              <button onClick={()=>setCategory('')}
                className="text-xs px-3 py-1 rounded-full border font-medium transition-colors"
                style={!category ? { backgroundColor: 'var(--accent)', borderColor: 'var(--accent)', color: '#fff' } : { backgroundColor: 'var(--surface)', color: 'var(--text-muted)', borderColor: 'var(--border-2)' }}>All</button>
              {categories.map(c => (
                <button key={c.value} onClick={()=>setCategory(category===c.value?'':c.value)}
                  className={`text-xs px-3 py-1 rounded-full border font-medium transition-colors ${category===c.value?`${c.bg} ${c.color}`:''}`}
                  style={category!==c.value?{backgroundColor:'var(--surface)',color:'var(--text-muted)',borderColor:'var(--border-2)'}:{}}>
                  {c.emoji} {c.label}
                </button>
              ))}
            </div>
          </div>
          <div className="flex flex-wrap gap-3">
            {languages.length > 0 && (
              <div className="flex-1 min-w-[140px]">
                <p className="text-xs font-medium text-ink-muted mb-1">Language</p>
                <select className="input text-sm" value={language} onChange={e=>setLanguage(e.target.value)}>
                  <option value="">All languages</option>
                  {languages.map(l=><option key={l} value={l}>{l}</option>)}
                </select>
              </div>
            )}
            <div className="flex-1 min-w-[130px]">
              <p className="text-xs font-medium text-ink-muted mb-1">From</p>
              <input type="date" className="input text-sm" value={fromDate} onChange={e=>setFromDate(e.target.value)} />
            </div>
            <div className="flex-1 min-w-[130px]">
              <p className="text-xs font-medium text-ink-muted mb-1">To</p>
              <input type="date" className="input text-sm" value={toDate} onChange={e=>setToDate(e.target.value)} />
            </div>
          </div>
          {hasFilters && <button onClick={clearFilters} className="text-xs text-ink-subtle hover:text-ink-muted font-medium">Clear filters</button>}
        </div>
      )}

      {loading && (
        <div className="flex justify-center py-12">
          <div className="w-6 h-6 border-2 border-brand-500 border-t-transparent rounded-full animate-spin" />
        </div>
      )}

      {/* ════════════════ GRID VIEW ════════════════ */}
      {!loading && view === 'grid' && (
        <>
          {entries.length === 0 ? (
            <div className="text-center py-16 text-ink-subtle">
              <p className="text-5xl mb-4">🎙️</p>
              <p className="font-medium">{query||hasFilters?'No results found':'No entries yet'}</p>
              {!query && !hasFilters && <p className="text-sm mt-1">Hit the record button to capture your first thought</p>}
              {hasFilters && <button onClick={clearFilters} className="mt-3 text-sm text-brand-600 hover:underline">Clear filters</button>}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {entries.map(e => <EntryCard key={e.id} entry={e} categories={categories} notionConnected={notionConnected} onDelete={()=>deleteEntry(e.id)} onSync={()=>syncEntry(e.id)} />)}
            </div>
          )}
        </>
      )}

      {/* ════════════════ CALENDAR VIEW ════════════════ */}
      {!loading && view === 'calendar' && (
        <div className="flex flex-col lg:flex-row gap-6">
          <div className="flex-1">
            <div className="flex items-center justify-between mb-4">
              <button onClick={prevMonth} className="btn-secondary px-3 py-1.5 text-sm">←</button>
              <h2 className="font-semibold text-ink">{MONTHS[calMonth]} {calYear}</h2>
              <button onClick={nextMonth} className="btn-secondary px-3 py-1.5 text-sm">→</button>
            </div>
            <div className="grid grid-cols-7 mb-1">
              {WEEKDAYS.map(d=><div key={d} className="text-center text-xs font-medium text-ink-subtle py-1">{d}</div>)}
            </div>
            <div className="grid grid-cols-7 gap-1">
              {[...Array(firstDayOfMonth(calYear,calMonth)).fill(null),
                ...Array.from({length:daysInMonth(calYear,calMonth)},(_,i)=>i+1)
              ].map((day,i) => {
                if (!day) return <div key={`e-${i}`} />
                const key = isoDate(calYear,calMonth,day)
                const dayEntries = dayMap[key]??[]
                const dayMoods = moods[key]??[]
                const isToday = key === todayKey()
                const isSel = key === selectedDay
                return (
                  <button key={key} onClick={()=>setSelectedDay(isSel?null:key)}
                    className={`relative flex flex-col items-center p-1 rounded-xl transition-all min-h-[56px] ${isSel?'bg-brand-600 text-white shadow-md':isToday?'bg-brand-50':'hover:bg-surface-2'}`}>
                    <span className={`text-sm font-medium mt-0.5 ${isSel?'text-white':isToday?'text-brand-600':'text-ink-muted'}`}>{day}</span>
                    {/* Mood emojis */}
                    {dayMoods.length>0 && (
                      <div className="flex flex-wrap justify-center gap-0.5 mt-0.5 max-w-full px-0.5">
                        {dayMoods.slice(0,5).map((em,idx)=>(
                          <span key={idx} className="text-[10px] leading-none">{em}</span>
                        ))}
                        {dayMoods.length>5 && <span className={`text-[8px] ${isSel?'text-white/70':'text-ink-subtle'}`}>+{dayMoods.length-5}</span>}
                      </div>
                    )}
                    {/* Entry dots */}
                    {dayEntries.length>0 && (
                      <div className="flex flex-wrap justify-center gap-0.5 mt-0.5">
                        {dayEntries.slice(0,3).map((e,idx)=>(
                          <span key={idx} className={`w-1 h-1 rounded-full ${isSel?'bg-white/70':e.category?(catMeta(e.category)?.dot??'bg-ink-subtle'):'bg-ink-subtle'}`} />
                        ))}
                        {dayEntries.length>3 && <span className={`text-[8px] ${isSel?'text-white/70':'text-ink-subtle'}`}>+{dayEntries.length-3}</span>}
                      </div>
                    )}
                  </button>
                )
              })}
            </div>
          </div>

          {/* Day panel */}
          <div className="lg:w-80 space-y-4">
            {selectedDay ? (
              <>
                <h3 className="font-semibold text-ink">
                  {new Date(selectedDay+'T12:00:00').toLocaleDateString('en-US',{weekday:'long',month:'long',day:'numeric'})}
                </h3>

                {/* Mood picker */}
                <div className="card p-4">
                  <div className="flex items-center justify-between mb-2">
                    <p className="text-xs font-semibold text-ink-muted uppercase tracking-wide">How did you feel?</p>
                    {(moods[selectedDay]??[]).length>0 && (
                      <button onClick={()=>saveMood(selectedDay,[])} className="text-xs text-ink-subtle hover:text-red-400">Clear</button>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {MOOD_EMOJIS.map(m=>{
                      const active=(moods[selectedDay]??[]).includes(m.emoji)
                      const atMax=(moods[selectedDay]??[]).length>=10 && !active
                      return (
                        <button
                          key={m.emoji}
                          title={m.label}
                          disabled={atMax}
                          onClick={()=>toggleMoodEmoji(selectedDay,m.emoji)}
                          className={`text-xl rounded-lg p-1 transition-all ${active?'ring-2 scale-110':'hover:scale-110 opacity-60 hover:opacity-100'} ${atMax?'opacity-20 cursor-not-allowed':''}`}
                          style={active?{outline:`2px solid var(--accent)`,outlineOffset:'1px'}:{}}
                        >
                          {m.emoji}
                        </button>
                      )
                    })}
                  </div>
                  {(moods[selectedDay]??[]).length>0 && (
                    <div className="mt-2 flex flex-wrap gap-1">
                      {(moods[selectedDay]??[]).map((em,i)=>(
                        <span key={i} className="text-base">{em}</span>
                      ))}
                      <span className="text-xs text-ink-subtle self-center ml-1">{(moods[selectedDay]??[]).length}/10</span>
                    </div>
                  )}
                </div>

                {/* Entries */}
                {selectedEntries.length===0 ? (
                  <p className="text-sm text-ink-subtle text-center py-4">No recordings this day</p>
                ) : (
                  <div className="space-y-3">
                    {selectedEntries.map(e=>{
                      const m=catMeta(e.category)
                      return (
                        <Link key={e.id} href={`/journal/${e.id}`} className="block card p-4 hover:shadow-md transition-shadow">
                          {m && <span className={`text-xs px-2 py-0.5 rounded-full border font-medium ${m.bg} ${m.color}`}>{m.emoji} {m.label}</span>}
                          <p className="font-medium text-ink text-sm line-clamp-2 mt-1">{e.title||'Untitled'}</p>
                          <p className="text-xs text-ink-subtle mt-1">
                            {new Date(e.created_at).toLocaleTimeString('en-US',{hour:'2-digit',minute:'2-digit'})}
                            {e.audio_duration!=null&&<> · {Math.floor(e.audio_duration/60)}:{String(e.audio_duration%60|0).padStart(2,'0')}</>}
                          </p>
                          {e.tags.length>0&&(
                            <div className="flex flex-wrap gap-1 mt-2">
                              {e.tags.slice(0,3).map(t=><span key={t.id} className="text-xs bg-brand-50 text-brand-600 px-1.5 py-0.5 rounded-full">#{t.name}</span>)}
                            </div>
                          )}
                        </Link>
                      )
                    })}
                  </div>
                )}
              </>
            ) : (
              <div className="text-center py-12 text-ink-subtle">
                <p className="text-3xl mb-2">📅</p>
                <p className="text-sm">Click a day to log mood or see entries</p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ════════════════ TIMELINE VIEW ════════════════ */}
      {!loading && view === 'timeline' && (
        <>
          {entries.length === 0 ? (
            <div className="text-center py-16 text-ink-subtle">
              <p className="text-4xl mb-3">🧵</p>
              <p className="font-medium">{query||hasFilters?'No results found':'No entries yet'}</p>
              {hasFilters && <button onClick={clearFilters} className="mt-3 text-sm text-brand-600 hover:underline">Clear filters</button>}
            </div>
          ) : (
            <div className="max-w-2xl">
              {monthGroups.map((group, gi) => (
                <div key={group.label}>
                  <div className="flex items-center gap-3 mb-4 mt-2">
                    <div className={`h-px flex-1 ${activeCat?activeCat.line:'bg-surface-2'}`} />
                    <span className="text-xs font-semibold text-ink-muted uppercase tracking-wide shrink-0">{group.label}</span>
                    <div className={`h-px flex-1 ${activeCat?activeCat.line:'bg-surface-2'}`} />
                  </div>
                  <div className="relative">
                    {group.entries.length>1 && (
                      <div className={`absolute left-[15px] top-5 bottom-5 w-0.5 ${activeCat?activeCat.line:'bg-surface-2'}`} />
                    )}
                    <div className="space-y-4">
                      {group.entries.map((entry, ei) => {
                        const meta = catMeta(entry.category)
                        const isLast = gi===monthGroups.length-1 && ei===group.entries.length-1
                        return (
                          <div key={entry.id} className="flex gap-4">
                            <div className="shrink-0 flex flex-col items-center" style={{width:32}}>
                              <div className={`w-4 h-4 rounded-full ring-4 shrink-0 mt-1 ${meta?`${meta.dot} ring-${meta.dot.split('-')[1]}-100`:'bg-ink-subtle ring-surface-2'}`} />
                              {!isLast && <div className={`w-0.5 flex-1 mt-1 ${activeCat?activeCat.line:'bg-surface-2'}`} />}
                            </div>
                            <div className="flex-1 pb-4">
                              <Link href={`/journal/${entry.id}`} className="block card p-4 hover:shadow-md transition-all group">
                                <div className="flex items-center justify-between gap-2 mb-2">
                                  <span className="text-xs text-ink-subtle">
                                    {new Date(entry.created_at).toLocaleDateString('en-US',{weekday:'short',month:'short',day:'numeric'})}
                                    {' · '}{new Date(entry.created_at).toLocaleTimeString('en-US',{hour:'2-digit',minute:'2-digit'})}
                                  </span>
                                  {meta && <span className={`text-xs px-2 py-0.5 rounded-full border font-medium shrink-0 ${meta.bg} ${meta.color}`}>{meta.emoji} {meta.label}</span>}
                                </div>
                                <h3 className="font-semibold text-ink mb-2 group-hover:text-brand-700 transition-colors">{entry.title||'Untitled'}</h3>
                                {entry.tags.length>0 && (
                                  <div className="flex flex-wrap gap-1">
                                    {entry.tags.slice(0,5).map(t=><span key={t.id} className="text-xs bg-brand-50 text-brand-600 border border-brand-100 px-1.5 py-0.5 rounded-full">#{t.name}</span>)}
                                  </div>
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
              <div className="mt-8 text-center text-xs text-ink-subtle border-t border-theme pt-6">
                {entries.length} {entries.length===1?'entry':'entries'} · {monthGroups.length} {monthGroups.length===1?'month':'months'}
                {category && ` · ${catMeta(category)?.label}`}
              </div>
            </div>
          )}
        </>
      )}

      {/* ════════════════ LOOK BACK VIEW ════════════════ */}
      {view === 'lookback' && (
        <div className="max-w-2xl">

          {/* ── History panel ── */}
          {lbHistory.length > 0 && (
            <div className="card p-4 mb-4">
              <p className="text-xs font-semibold text-ink-muted uppercase tracking-wide mb-3">Previous sessions</p>
              <div className="space-y-1">
                {lbHistory.map(h => (
                  <div key={h.id} className="rounded-xl border border-theme overflow-hidden">
                    <button
                      className="w-full flex items-center gap-3 px-3 py-2.5 hover:bg-surface-2 transition-colors text-left"
                      onClick={() => setExpandedHistoryId(expandedHistoryId === h.id ? null : h.id)}
                    >
                      <span className="text-sm">🔭</span>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-ink truncate">{h.focus_label}</p>
                        <p className="text-xs text-ink-subtle">
                          {periodLabel(h.period)} · {h.entry_count} {h.entry_count === 1 ? 'entry' : 'entries'} · {new Date(h.created_at).toLocaleDateString('en-US', {month:'short',day:'numeric',year:'numeric'})}
                        </p>
                      </div>
                      <svg className={`w-4 h-4 text-ink-subtle transition-transform ${expandedHistoryId===h.id?'rotate-180':''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7"/></svg>
                      <button
                        onClick={async e => {
                          e.stopPropagation()
                          await fetch(`/api/lookback-history?id=${h.id}`, { method: 'DELETE' })
                          setLbHistory(prev => prev.filter(x => x.id !== h.id))
                          if (expandedHistoryId === h.id) setExpandedHistoryId(null)
                        }}
                        className="text-ink-subtle hover:text-red-400 transition-colors ml-1"
                        title="Remove from history"
                      >
                        <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12"/></svg>
                      </button>
                    </button>
                    {expandedHistoryId === h.id && (
                      <div className="px-4 py-3 bg-amber-50 border-t border-amber-100">
                        <div className="text-sm text-amber-900 leading-relaxed space-y-3">
                          {h.analysis.split('\n\n').map((para, i) => <p key={i}>{para}</p>)}
                        </div>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Focus picker */}
          <div className="card p-5 mb-4">
            <p className="text-xs font-semibold text-ink-muted uppercase tracking-wide mb-3">Explore a theme</p>

            {/* Category / Tag toggle */}
            <div className="flex gap-1 bg-surface-2 rounded-lg p-0.5 w-fit mb-4">
              {(['category','tag'] as const).map(t => (
                <button key={t} onClick={() => { setLbFocusType(t); setLbCategory(''); setSelectedCluster(null); setLbGenerated(false); setLbAnalysis('') }}
                  className={`text-xs px-3 py-1.5 rounded-md font-medium transition-all capitalize ${lbFocusType===t?'bg-surface shadow-sm text-ink':'text-ink-muted hover:text-ink'}`}>
                  {t === 'category' ? 'By category' : 'By tag'}
                </button>
              ))}
            </div>

            {lbFocusType === 'category' ? (
              <div className="flex flex-wrap gap-2">
                {categories.map(c => (
                  <button key={c.value} onClick={() => { setLbCategory(c.value); setLbGenerated(false); setLbAnalysis('') }}
                    className={`inline-flex items-center gap-1 text-xs font-medium px-3 py-1.5 rounded-full border transition-all ${lbCategory===c.value ? `${c.bg} ${c.color}` : 'bg-surface border-theme text-ink-muted hover:border-theme-2'}`}>
                    {c.emoji} {c.label}
                  </button>
                ))}
              </div>
            ) : clustersLoading ? (
              <div className="flex items-center gap-2 text-sm text-ink-subtle py-1">
                <span className="w-4 h-4 border-2 border-brand-400 border-t-transparent rounded-full animate-spin" />
                Grouping your tags…
              </div>
            ) : clusters.length === 0 ? (
              <p className="text-sm text-ink-subtle">No tags found in your entries yet.</p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {clusters.map(cluster => (
                  <button key={cluster.name}
                    onClick={() => { setSelectedCluster({ name: cluster.name, tags: cluster.tags }); setLbGenerated(false); setLbAnalysis('') }}
                    className={`inline-flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-full border font-medium transition-all ${selectedCluster?.name === cluster.name ? 'border-transparent text-white' : 'bg-surface border-theme text-ink-muted hover:border-theme-2'}`}
                    style={selectedCluster?.name === cluster.name ? { backgroundColor: 'var(--accent)', borderColor: 'var(--accent)' } : {}}
                    title={cluster.tags.join(', ')}>
                    {cluster.name}
                    <span className="opacity-50 font-normal">{cluster.entryCount}</span>
                  </button>
                ))}
              </div>
            )}

            {/* Time window */}
            <div className="mt-4 flex flex-wrap gap-2 items-center">
              <span className="text-xs text-ink-muted font-medium">Time window:</span>
              {([
                { value: 'month',   label: 'Last month' },
                { value: '3months', label: 'Last 3 months' },
                { value: '6months', label: 'Last 6 months' },
                { value: 'all',     label: 'All time' },
              ] as { value: LbPeriod; label: string }[]).map(p => (
                <button key={p.value} onClick={() => { setLbPeriod(p.value); setLbGenerated(false); setLbAnalysis('') }}
                  className={`text-xs px-3 py-1.5 rounded-full border font-medium transition-all ${lbPeriod===p.value ? 'border-transparent text-white' : 'bg-surface border-theme text-ink-muted hover:border-theme-2'}`}
                  style={lbPeriod===p.value ? { backgroundColor: 'var(--accent)', borderColor: 'var(--accent)' } : {}}>
                  {p.label}
                </button>
              ))}
            </div>

            {/* Generate button */}
            <button
              onClick={async () => {
                const isCategory = lbFocusType === 'category'
                if (isCategory && !lbCategory) return
                if (!isCategory && !selectedCluster) return
                setLbLoading(true); setLbError(''); setLbAnalysis(''); setLbGenerated(false)

                const sp = new URLSearchParams()
                if (isCategory) sp.set('category', lbCategory)
                if (lbPeriod !== 'all') {
                  const d = new Date()
                  if (lbPeriod === 'month')   d.setDate(d.getDate() - 30)
                  if (lbPeriod === '3months') d.setMonth(d.getMonth() - 3)
                  if (lbPeriod === '6months') d.setMonth(d.getMonth() - 6)
                  sp.set('from', d.toISOString().slice(0, 10))
                }
                const entriesRes = await fetch(`/api/entries?${sp}`)
                let filtered: EntryWithMeta[] = await entriesRes.json()
                if (!isCategory && selectedCluster) {
                  const clusterTagSet = new Set(selectedCluster.tags.map(t => t.toLowerCase()))
                  filtered = filtered.filter(e => e.tags.some(t => clusterTagSet.has(t.name.toLowerCase())))
                }
                setLbEntries(filtered.slice().sort((a, b) => a.created_at.localeCompare(b.created_at)))

                const focusLabel = isCategory
                  ? `${catMeta(lbCategory)?.emoji ?? ''} ${catMeta(lbCategory)?.label ?? lbCategory}`
                  : selectedCluster!.name

                const insightsBody = isCategory
                  ? { focusType: 'category' as const, focusValue: lbCategory, period: lbPeriod }
                  : { focusType: 'tags' as const, focusTags: selectedCluster!.tags, focusLabel: selectedCluster!.name, period: lbPeriod }
                const res = await fetch('/api/insights', {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify(insightsBody),
                })
                const data = await res.json()
                if (data.error) {
                  setLbError(data.error)
                } else {
                  setLbAnalysis(data.analysis)
                  setLbGenerated(true)
                  // Save to history
                  const histRes = await fetch('/api/lookback-history', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                      focusType: isCategory ? 'category' : 'tags',
                      focusLabel,
                      focusValue: isCategory ? lbCategory : selectedCluster!.tags.join(','),
                      period: lbPeriod,
                      analysis: data.analysis,
                      entryCount: filtered.length,
                    }),
                  })
                  const newHistItem = await histRes.json()
                  const newItem: LookbackHistoryItem = { id: newHistItem.id, focus_type: isCategory ? 'category' : 'tags', focus_label: focusLabel, focus_value: isCategory ? lbCategory : selectedCluster!.tags.join(','), period: lbPeriod, analysis: data.analysis, entry_count: filtered.length, created_at: newHistItem.created_at }
                  setLbHistory(prev => [newItem, ...prev].slice(0, 20))
                }
                setLbLoading(false)
              }}
              disabled={lbLoading || !(lbFocusType === 'category' ? lbCategory : selectedCluster)}
              className="mt-4 btn-primary flex items-center gap-2"
            >
              {lbLoading && <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />}
              {lbLoading ? 'Generating insights…' : lbGenerated ? 'Regenerate' : 'Generate insights'}
            </button>
            {lbError && <p className="mt-2 text-sm text-red-500">{lbError}</p>}
          </div>

          {/* Current insights card */}
          {lbGenerated && lbAnalysis && (
            <div className="card p-6 mb-5 bg-gradient-to-br from-amber-50 to-orange-50 border-amber-100">
              <div className="flex items-center gap-2 mb-3">
                <span className="text-lg">✦</span>
                <h2 className="font-semibold text-amber-900 text-sm">
                  {lbFocusType === 'category'
                    ? `${catMeta(lbCategory)?.emoji ?? ''} ${catMeta(lbCategory)?.label ?? lbCategory} — your evolution`
                    : `${selectedCluster?.name ?? ''} — your evolution`}
                </h2>
                <span className="ml-auto text-xs text-amber-700 opacity-70">{lbEntries.length} {lbEntries.length === 1 ? 'entry' : 'entries'}</span>
              </div>
              <div className="text-sm text-amber-900 leading-relaxed space-y-3">
                {lbAnalysis.split('\n\n').map((para, i) => <p key={i}>{para}</p>)}
              </div>
            </div>
          )}

          {/* Contributing entries */}
          {lbGenerated && lbEntries.length > 0 && (
            <div>
              <p className="text-xs font-semibold text-ink-muted uppercase tracking-wide mb-3">Entries in this reflection</p>
              <div className="space-y-2">
                {lbEntries.map(e => {
                  const m = catMeta(e.category)
                  return (
                    <Link key={e.id} href={`/journal/${e.id}`}
                      className="flex items-start gap-3 p-3 rounded-xl hover:bg-surface-2 transition-colors group">
                      <div className="text-center shrink-0 pt-0.5">
                        <p className="text-xs font-bold text-ink">{new Date(e.created_at).toLocaleDateString('en-US',{month:'short',day:'numeric'})}</p>
                        <p className="text-xs text-ink-subtle">{new Date(e.created_at).getFullYear()}</p>
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-ink truncate group-hover:text-brand-600">{e.title || 'Untitled'}</p>
                        {m && <span className={`text-xs px-1.5 py-0.5 rounded-full border font-medium ${m.bg} ${m.color}`}>{m.emoji} {m.label}</span>}
                      </div>
                      <svg className="w-4 h-4 text-ink-subtle shrink-0 mt-0.5 opacity-0 group-hover:opacity-100 transition-opacity" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7"/></svg>
                    </Link>
                  )
                })}
              </div>
            </div>
          )}

          {!lbGenerated && !lbLoading && lbHistory.length === 0 && (
            <div className="text-center py-12 text-ink-subtle">
              <p className="text-4xl mb-3">🔭</p>
              <p className="text-sm">Pick a category or tag above to see how that theme has evolved</p>
            </div>
          )}
          {!lbGenerated && !lbLoading && lbHistory.length > 0 && (
            <div className="text-center py-6 text-ink-subtle">
              <p className="text-sm">↑ Your previous sessions are above · generate a new one below</p>
            </div>
          )}
        </div>
      )}

      {/* ── Floating Record button ── */}
      <button onClick={()=>router.push('/record')}
        className="fixed bottom-24 right-5 md:bottom-8 md:right-8 w-14 h-14 bg-brand-600 hover:bg-brand-700 text-white rounded-full shadow-lg flex items-center justify-center transition-all hover:scale-105 z-40">
        <svg className="w-6 h-6" fill="currentColor" viewBox="0 0 24 24">
          <path d="M12 18.75a6 6 0 006-6v-1.5m-6 7.5a6 6 0 01-6-6v-1.5m6 7.5v3.75m-3.75 0h7.5M12 15.75a3 3 0 01-3-3V4.5a3 3 0 116 0v8.25a3 3 0 01-3 3z" />
        </svg>
      </button>
    </div>
  )
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

function periodLabel(p: string) {
  return { month: 'Last month', '3months': 'Last 3 months', '6months': 'Last 6 months', all: 'All time' }[p] ?? p
}

// ─── Icons ────────────────────────────────────────────────────────────────────

function NotionIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="currentColor">
      <path d="M4.459 4.208c.746.606 1.026.56 2.428.466l13.215-.793c.28 0 .047-.28-.046-.326L17.86 1.968c-.42-.326-.981-.7-2.055-.607L3.01 2.295c-.466.046-.56.28-.374.466zm.793 3.08v13.904c0 .747.373 1.027 1.214.98l14.523-.84c.841-.046.935-.56.935-1.167V6.354c0-.606-.233-.933-.748-.887l-15.177.887c-.56.047-.747.327-.747.933zm14.337.745c.093.42 0 .84-.42.888l-.7.14v10.264c-.608.327-1.168.514-1.635.514-.748 0-.935-.234-1.495-.933l-4.577-7.186v6.952L12.21 19s0 .84-1.168.84l-3.222.186c-.093-.186 0-.653.327-.746l.84-.233V9.854L7.822 9.76c-.094-.42.14-1.026.793-1.073l3.456-.233 4.764 7.279v-6.44l-1.215-.139c-.093-.514.28-.887.747-.933z"/>
    </svg>
  )
}

function GridIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 6A2.25 2.25 0 016 3.75h2.25A2.25 2.25 0 0110.5 6v2.25a2.25 2.25 0 01-2.25 2.25H6a2.25 2.25 0 01-2.25-2.25V6zM3.75 15.75A2.25 2.25 0 016 13.5h2.25a2.25 2.25 0 012.25 2.25V18a2.25 2.25 0 01-2.25 2.25H6A2.25 2.25 0 013.75 18v-2.25zM13.5 6a2.25 2.25 0 012.25-2.25H18A2.25 2.25 0 0120.25 6v2.25A2.25 2.25 0 0118 10.5h-2.25a2.25 2.25 0 01-2.25-2.25V6zM13.5 15.75a2.25 2.25 0 012.25-2.25H18a2.25 2.25 0 012.25 2.25V18A2.25 2.25 0 0118 20.25h-2.25A2.25 2.25 0 0113.5 18v-2.25z" />
    </svg>
  )
}

function CalendarIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M6.75 3v2.25M17.25 3v2.25M3 18.75V7.5a2.25 2.25 0 012.25-2.25h13.5A2.25 2.25 0 0121 7.5v11.25m-18 0A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75m-18 0v-7.5A2.25 2.25 0 015.25 9h13.5A2.25 2.25 0 0121 11.25v7.5" />
    </svg>
  )
}

function TimelineIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 12h16.5m-16.5 3.75h16.5M3.75 19.5h16.5M5.625 4.5h12.75a1.875 1.875 0 010 3.75H5.625a1.875 1.875 0 010-3.75z" />
    </svg>
  )
}

function LookBackIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M12 6v6h4.5m4.5 0a9 9 0 11-18 0 9 9 0 0118 0z" />
    </svg>
  )
}
