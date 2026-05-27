'use client'
import { useEffect, useState, useCallback } from 'react'
import Link from 'next/link'
import type { EntryWithMeta, Category } from '@/lib/types'

// ─── Category colors ──────────────────────────────────────────────────────────

const CAT_DOT: Record<Category, string> = {
  feelings:      'bg-purple-400',
  tasks:         'bg-blue-400',
  documentation: 'bg-gray-400',
  reflection:    'bg-amber-400',
  memory:        'bg-green-400',
  ideas:         'bg-yellow-400',
}

const CAT_COLOR: Record<Category, string> = {
  feelings:      'text-purple-700 bg-purple-50 border-purple-200',
  tasks:         'text-blue-700 bg-blue-50 border-blue-200',
  documentation: 'text-gray-700 bg-gray-50 border-gray-200',
  reflection:    'text-amber-700 bg-amber-50 border-amber-200',
  memory:        'text-green-700 bg-green-50 border-green-200',
  ideas:         'text-yellow-700 bg-yellow-50 border-yellow-200',
}

const CAT_EMOJI: Record<Category, string> = {
  feelings: '💭', tasks: '✅', documentation: '📝',
  reflection: '🔍', memory: '✨', ideas: '💡',
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function daysInMonth(year: number, month: number) {
  return new Date(year, month + 1, 0).getDate()
}

function firstDayOfMonth(year: number, month: number) {
  return new Date(year, month, 1).getDay() // 0=Sun
}

function dateKey(date: Date) {
  return date.toISOString().slice(0, 10)
}

const MONTHS = ['January','February','March','April','May','June',
                'July','August','September','October','November','December']
const DAYS = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat']

// ─── Main page ────────────────────────────────────────────────────────────────

export default function CalendarPage() {
  const today = new Date()
  const [year, setYear]   = useState(today.getFullYear())
  const [month, setMonth] = useState(today.getMonth())
  const [entries, setEntries] = useState<EntryWithMeta[]>([])
  const [loading, setLoading] = useState(true)
  const [selectedDay, setSelectedDay] = useState<string | null>(
    dateKey(today)
  )

  const load = useCallback(async (y: number, m: number) => {
    setLoading(true)
    const from = `${y}-${String(m + 1).padStart(2, '0')}-01`
    const lastDay = daysInMonth(y, m)
    const to = `${y}-${String(m + 1).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`
    const res = await fetch(`/api/entries?from=${from}&to=${to}`)
    setEntries(await res.json())
    setLoading(false)
  }, [])

  useEffect(() => { load(year, month) }, [year, month, load])

  function prevMonth() {
    if (month === 0) { setYear(y => y - 1); setMonth(11) }
    else setMonth(m => m - 1)
    setSelectedDay(null)
  }

  function nextMonth() {
    if (month === 11) { setYear(y => y + 1); setMonth(0) }
    else setMonth(m => m + 1)
    setSelectedDay(null)
  }

  // Group entries by date string
  const byDay = entries.reduce<Record<string, EntryWithMeta[]>>((acc, e) => {
    const key = e.created_at.slice(0, 10)
    if (!acc[key]) acc[key] = []
    acc[key].push(e)
    return acc
  }, {})

  const selectedEntries = selectedDay ? (byDay[selectedDay] ?? []) : []

  const totalDays = daysInMonth(year, month)
  const startDay  = firstDayOfMonth(year, month)

  // Calendar grid cells: nulls for empty leading cells
  const cells: (number | null)[] = [
    ...Array(startDay).fill(null),
    ...Array.from({ length: totalDays }, (_, i) => i + 1),
  ]

  return (
    <div className="max-w-5xl mx-auto px-4 py-8">
      <h1 className="text-2xl font-bold text-gray-900 mb-6">Calendar</h1>

      <div className="flex flex-col lg:flex-row gap-6">
        {/* Calendar */}
        <div className="flex-1">
          {/* Month nav */}
          <div className="flex items-center justify-between mb-4">
            <button onClick={prevMonth} className="btn-secondary px-3 py-1.5 text-sm">←</button>
            <h2 className="font-semibold text-gray-900">{MONTHS[month]} {year}</h2>
            <button onClick={nextMonth} className="btn-secondary px-3 py-1.5 text-sm">→</button>
          </div>

          {/* Day headers */}
          <div className="grid grid-cols-7 mb-1">
            {DAYS.map(d => (
              <div key={d} className="text-center text-xs font-medium text-gray-400 py-1">{d}</div>
            ))}
          </div>

          {/* Day cells */}
          <div className="grid grid-cols-7 gap-1">
            {cells.map((day, i) => {
              if (!day) return <div key={`empty-${i}`} />
              const key = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`
              const dayEntries = byDay[key] ?? []
              const isToday = key === dateKey(today)
              const isSelected = key === selectedDay

              return (
                <button
                  key={key}
                  onClick={() => setSelectedDay(isSelected ? null : key)}
                  className={`
                    relative flex flex-col items-center p-1.5 rounded-xl transition-all min-h-[52px]
                    ${isSelected ? 'bg-brand-600 text-white shadow-md' : isToday ? 'bg-brand-50 text-brand-700' : 'hover:bg-gray-50'}
                  `}
                >
                  <span className={`text-sm font-medium mb-1 ${isSelected ? 'text-white' : isToday ? 'text-brand-600' : 'text-gray-700'}`}>
                    {day}
                  </span>
                  {dayEntries.length > 0 && (
                    <div className="flex flex-wrap justify-center gap-0.5">
                      {dayEntries.slice(0, 4).map((e, idx) => (
                        <span
                          key={idx}
                          className={`w-1.5 h-1.5 rounded-full ${
                            isSelected ? 'bg-white/80' :
                            e.category ? CAT_DOT[e.category] : 'bg-gray-300'
                          }`}
                        />
                      ))}
                      {dayEntries.length > 4 && (
                        <span className={`text-[9px] ${isSelected ? 'text-white/80' : 'text-gray-400'}`}>
                          +{dayEntries.length - 4}
                        </span>
                      )}
                    </div>
                  )}
                </button>
              )
            })}
          </div>

          {loading && (
            <div className="flex justify-center mt-6">
              <div className="w-5 h-5 border-2 border-brand-500 border-t-transparent rounded-full animate-spin" />
            </div>
          )}

          {/* Legend */}
          <div className="mt-6 flex flex-wrap gap-3">
            {(Object.entries(CAT_DOT) as [Category, string][]).map(([cat, dot]) => (
              <div key={cat} className="flex items-center gap-1.5 text-xs text-gray-500">
                <span className={`w-2 h-2 rounded-full ${dot}`} />
                {cat.charAt(0).toUpperCase() + cat.slice(1)}
              </div>
            ))}
          </div>
        </div>

        {/* Day detail panel */}
        <div className="lg:w-80">
          {selectedDay ? (
            <div>
              <h3 className="font-semibold text-gray-900 mb-3">
                {new Date(selectedDay + 'T12:00:00').toLocaleDateString('en-US', {
                  weekday: 'long', month: 'long', day: 'numeric', year: 'numeric'
                })}
              </h3>
              {selectedEntries.length === 0 ? (
                <p className="text-sm text-gray-400 py-8 text-center">No entries on this day</p>
              ) : (
                <div className="space-y-3">
                  {selectedEntries.map(e => (
                    <Link key={e.id} href={`/journal/${e.id}`}
                      className="block card p-4 hover:shadow-md transition-shadow">
                      <div className="flex items-start gap-2 mb-1">
                        {e.category && (
                          <span className={`shrink-0 text-xs px-2 py-0.5 rounded-full border font-medium ${CAT_COLOR[e.category]}`}>
                            {CAT_EMOJI[e.category]} {e.category}
                          </span>
                        )}
                      </div>
                      <p className="font-medium text-gray-900 text-sm line-clamp-2">{e.title || 'Untitled'}</p>
                      <p className="text-xs text-gray-400 mt-1">
                        {new Date(e.created_at).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}
                        {e.audio_duration != null && (
                          <> · {Math.floor(e.audio_duration / 60)}:{String(e.audio_duration % 60 | 0).padStart(2, '0')}</>
                        )}
                      </p>
                      {e.tags.length > 0 && (
                        <div className="flex flex-wrap gap-1 mt-2">
                          {e.tags.slice(0, 3).map(t => (
                            <span key={t.id} className="text-xs bg-brand-50 text-brand-600 px-1.5 py-0.5 rounded-full">
                              #{t.name}
                            </span>
                          ))}
                        </div>
                      )}
                    </Link>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <div className="text-center py-12 text-gray-400">
              <p className="text-3xl mb-2">📅</p>
              <p className="text-sm">Click a day to see entries</p>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
