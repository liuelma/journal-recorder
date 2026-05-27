'use client'
import { useEffect, useState } from 'react'
import { useTheme, THEMES } from '@/lib/theme'
import { DEFAULT_CATEGORIES, COLOR_PRESETS, type CategoryConfig } from '@/lib/categories'

export default function SettingsPage() {
  const { theme, setTheme } = useTheme()
  const [openaiKey, setOpenaiKey] = useState('')
  const [anthropicKey, setAnthropicKey] = useState('')
  const [hasOpenai, setHasOpenai] = useState(false)
  const [hasAnthropic, setHasAnthropic] = useState(false)
  const [showOpenai, setShowOpenai] = useState(false)
  const [showAnthropic, setShowAnthropic] = useState(false)
  const [message, setMessage] = useState('')
  const [saving, setSaving] = useState(false)
  const [backfilling, setBackfilling] = useState(false)
  const [backfillResult, setBackfillResult] = useState('')
  const [linkingAudio, setLinkingAudio] = useState(false)
  const [linkAudioResult, setLinkAudioResult] = useState('')
  const [cleaningUp, setCleaningUp] = useState(false)
  const [cleanupResult, setCleanupResult] = useState('')
  const [notionToken, setNotionToken] = useState('')
  const [notionDbId, setNotionDbId] = useState('')
  const [notionConnected, setNotionConnected] = useState(false)
  const [notionDbTitle, setNotionDbTitle] = useState('')
  const [notionConnecting, setNotionConnecting] = useState(false)
  const [notionConnectMsg, setNotionConnectMsg] = useState('')
  const [notionSyncing, setNotionSyncing] = useState(false)
  const [notionSyncResult, setNotionSyncResult] = useState('')

  // Category management
  const [categories, setCategories] = useState<CategoryConfig[]>(DEFAULT_CATEGORIES)
  const [editingCatIdx, setEditingCatIdx] = useState<number | null>(null)
  const [catDraft, setCatDraft] = useState<CategoryConfig | null>(null)
  const [addingCat, setAddingCat] = useState(false)
  const [newCat, setNewCat] = useState<Partial<CategoryConfig>>({ emoji: '⭐', label: '', value: '' })
  const [selectedPreset, setSelectedPreset] = useState(COLOR_PRESETS[0])
  const [catSaving, setCatSaving] = useState(false)

  async function saveCategories(updated: CategoryConfig[]) {
    setCatSaving(true)
    await fetch('/api/categories', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(updated),
    })
    setCategories(updated)
    setCatSaving(false)
  }

  useEffect(() => {
    fetch('/api/settings').then(r => r.json()).then(d => {
      setHasOpenai(d.has_openai)
      setHasAnthropic(d.has_anthropic)
    })
    fetch('/api/notion/connect').then(r => r.json()).then(d => {
      if (d.connected) { setNotionConnected(true); setNotionDbTitle(d.title) }
    })
    fetch('/api/categories').then(r => r.json()).then(setCategories)
  }, [])

  async function cleanup() {
    if (!confirm('Delete all stuck "processing" entries with no content? This cannot be undone.')) return
    setCleaningUp(true)
    setCleanupResult('')
    const res = await fetch('/api/cleanup', { method: 'DELETE' })
    const data = await res.json()
    setCleanupResult(data.deleted > 0 ? `✓ Removed ${data.deleted} stuck entries` : 'No stuck entries found')
    setCleaningUp(false)
  }

  async function backfill() {
    setBackfilling(true)
    setBackfillResult('')
    const res = await fetch('/api/backfill', { method: 'POST' })
    const data = await res.json()
    if (data.error) {
      setBackfillResult(`Error: ${data.error}`)
    } else if (data.message) {
      setBackfillResult(data.message)
    } else if (data.updated === data.total) {
      setBackfillResult(`✓ Updated all ${data.updated} entries`)
    } else if (data.updated > 0) {
      setBackfillResult(`✓ Updated ${data.updated} of ${data.total} entries`)
    } else {
      setBackfillResult(`Failed to classify entries — check your Anthropic key`)
    }
    setBackfilling(false)
  }

  async function save() {
    setSaving(true)
    await fetch('/api/settings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ openai_key: openaiKey || undefined, anthropic_key: anthropicKey || undefined }),
    })
    setSaving(false)
    setMessage('✓ Keys saved')
    if (openaiKey) setHasOpenai(true)
    if (anthropicKey) setHasAnthropic(true)
    setOpenaiKey('')
    setAnthropicKey('')
    setTimeout(() => setMessage(''), 3000)
  }

  return (
    <div className="max-w-lg mx-auto px-4 py-8">
      <h1 className="text-2xl font-bold text-ink mb-8">Settings</h1>

      <div className="space-y-6">

        {/* Theme */}
        <div className="card p-5">
          <h2 className="font-semibold text-ink mb-1">Appearance</h2>
          <p className="text-xs text-ink-muted mb-4">Choose a colour theme for the app.</p>
          <div className="grid grid-cols-3 gap-2">
            {THEMES.map(t => (
              <button
                key={t.id}
                onClick={() => setTheme(t.id)}
                className="flex items-center gap-2 px-3 py-2.5 rounded-xl border text-sm font-medium transition-all"
                style={theme === t.id
                  ? { borderColor: 'var(--accent)', backgroundColor: 'var(--accent-light)', color: 'var(--accent)' }
                  : { borderColor: 'var(--border-2)', backgroundColor: t.bg, color: '#555' }
                }
              >
                <span
                  className="w-3.5 h-3.5 rounded-full shrink-0 border border-black/10"
                  style={{ backgroundColor: t.accent }}
                />
                {t.label}
              </button>
            ))}
          </div>
        </div>
        {/* OpenAI */}
        <div className="card p-5">
          <div className="flex items-center justify-between mb-1">
            <h2 className="font-semibold text-ink">OpenAI API Key</h2>
            {hasOpenai && <span className="text-xs text-green-600 font-medium bg-green-50 px-2 py-0.5 rounded-full">✓ Configured</span>}
          </div>
          <p className="text-xs text-ink-muted mb-3">Used for audio transcription (Whisper). Get one at <a href="https://platform.openai.com/api-keys" target="_blank" className="text-brand-600 underline">platform.openai.com</a></p>
          <div className="flex gap-2">
            <div className="relative flex-1">
              <input
                type={showOpenai ? 'text' : 'password'}
                className="input pr-9"
                placeholder={hasOpenai ? 'Enter new key to update…' : 'sk-…'}
                value={openaiKey}
                onChange={e => setOpenaiKey(e.target.value)}
              />
              <button onClick={() => setShowOpenai(v => !v)} className="absolute right-3 top-2.5 text-ink-subtle hover:text-ink-muted">
                {showOpenai ? '🙈' : '👁️'}
              </button>
            </div>
          </div>
        </div>

        {/* Anthropic */}
        <div className="card p-5">
          <div className="flex items-center justify-between mb-1">
            <h2 className="font-semibold text-ink">Anthropic API Key</h2>
            {hasAnthropic && <span className="text-xs text-green-600 font-medium bg-green-50 px-2 py-0.5 rounded-full">✓ Configured</span>}
          </div>
          <p className="text-xs text-ink-muted mb-3">Used to generate smart summaries (Claude). Get one at <a href="https://console.anthropic.com" target="_blank" className="text-brand-600 underline">console.anthropic.com</a></p>
          <div className="relative">
            <input
              type={showAnthropic ? 'text' : 'password'}
              className="input pr-9"
              placeholder={hasAnthropic ? 'Enter new key to update…' : 'sk-ant-…'}
              value={anthropicKey}
              onChange={e => setAnthropicKey(e.target.value)}
            />
            <button onClick={() => setShowAnthropic(v => !v)} className="absolute right-3 top-2.5 text-ink-subtle hover:text-ink-muted">
              {showAnthropic ? '🙈' : '👁️'}
            </button>
          </div>
        </div>

        <button
          onClick={save}
          disabled={saving || (!openaiKey && !anthropicKey)}
          className="btn-primary w-full"
        >
          {saving ? 'Saving…' : 'Save Keys'}
        </button>

        {message && <p className="text-center text-green-600 text-sm font-medium">{message}</p>}

        {/* Cleanup */}
        <div className="card p-5">
          <h2 className="font-semibold text-ink mb-1">Clean Up Stuck Entries</h2>
          <p className="text-xs text-ink-muted mb-3">
            Removes entries that got stuck in "processing" because the API wasn't configured at the time. These have no audio or transcript and can't be recovered.
          </p>
          <button
            onClick={cleanup}
            disabled={cleaningUp}
            className="btn-secondary text-sm w-full"
          >
            {cleaningUp ? (
              <span className="flex items-center justify-center gap-2">
                <span className="w-4 h-4 border-2 border-ink-subtle border-t-transparent rounded-full animate-spin" />
                Cleaning up…
              </span>
            ) : 'Remove stuck entries'}
          </button>
          {cleanupResult && (
            <p className="text-sm text-center mt-2 text-ink-muted">{cleanupResult}</p>
          )}
        </div>

        {/* Backfill */}
        <div className="card p-5">
          <h2 className="font-semibold text-ink mb-1">Backfill Category & Language</h2>
          <p className="text-xs text-ink-muted mb-3">
            Automatically classify your older recordings that are missing a category or language. Uses Claude Haiku (very cheap — a few cents for hundreds of entries).
          </p>
          <button
            onClick={backfill}
            disabled={backfilling}
            className="btn-secondary text-sm w-full"
          >
            {backfilling ? (
              <span className="flex items-center justify-center gap-2">
                <span className="w-4 h-4 border-2 border-ink-subtle border-t-transparent rounded-full animate-spin" />
                Classifying entries…
              </span>
            ) : 'Run backfill'}
          </button>
          {backfillResult && (
            <p className="text-sm text-center mt-2 text-ink-muted">{backfillResult}</p>
          )}
        </div>

        {/* Notion sync */}
        <div className="card p-5">
          <div className="flex items-center justify-between mb-1">
            <h2 className="font-semibold text-ink">Notion Sync</h2>
            {notionConnected && (
              <span className="text-xs text-green-600 font-medium bg-green-50 px-2 py-0.5 rounded-full">✓ Connected</span>
            )}
          </div>

          {notionConnected ? (
            <div className="space-y-3">
              <p className="text-xs text-ink-muted">
                Syncing to <span className="font-medium text-ink">{notionDbTitle}</span>. Each entry becomes a Notion page with its summary, AI wisdom, and transcript.
              </p>
              <div className="flex gap-2">
                <button
                  onClick={async () => {
                    setNotionSyncing(true); setNotionSyncResult('')
                    const res = await fetch('/api/notion/sync', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ all: true }) })
                    const d = await res.json()
                    setNotionSyncResult(d.error ? `Error: ${d.error}` : d.errors ? `Synced ${d.synced}, failed ${d.errors} — ${d.firstError ?? 'unknown error'}` : `✓ Synced ${d.synced} entr${d.synced === 1 ? 'y' : 'ies'}`)
                    setNotionSyncing(false)
                  }}
                  disabled={notionSyncing}
                  className="btn-primary text-sm flex items-center gap-2"
                >
                  {notionSyncing && <span className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />}
                  {notionSyncing ? 'Syncing…' : 'Sync all entries'}
                </button>
                <button
                  onClick={async () => {
                    await fetch('/api/notion/connect', { method: 'DELETE' })
                    setNotionConnected(false); setNotionDbTitle(''); setNotionSyncResult('')
                  }}
                  className="btn-secondary text-sm"
                >
                  Disconnect
                </button>
              </div>
              {notionSyncResult && <p className="text-xs text-ink-muted">{notionSyncResult}</p>}
            </div>
          ) : (
            <div className="space-y-3">
              <p className="text-xs text-ink-muted">
                Connect a Notion database to sync your journal entries. You'll need a Notion integration token and a database ID.{' '}
                <a href="https://developers.notion.com/docs/create-a-notion-integration" target="_blank" className="text-brand-600 underline">How to get these →</a>
              </p>
              <div className="space-y-2">
                <input
                  type="password"
                  className="input text-sm"
                  placeholder="Integration token (secret_…)"
                  value={notionToken}
                  onChange={e => setNotionToken(e.target.value)}
                />
                <input
                  type="text"
                  className="input text-sm font-mono"
                  placeholder="Database ID (from Notion page URL)"
                  value={notionDbId}
                  onChange={e => setNotionDbId(e.target.value)}
                />
              </div>
              <button
                onClick={async () => {
                  setNotionConnecting(true); setNotionConnectMsg('')
                  const res = await fetch('/api/notion/connect', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ token: notionToken, databaseId: notionDbId }) })
                  const d = await res.json()
                  if (d.ok) { setNotionConnected(true); setNotionDbTitle(d.title); setNotionToken(''); setNotionDbId('') }
                  else setNotionConnectMsg(d.error ?? 'Connection failed')
                  setNotionConnecting(false)
                }}
                disabled={notionConnecting || !notionToken.trim() || !notionDbId.trim()}
                className="btn-primary text-sm flex items-center gap-2"
              >
                {notionConnecting && <span className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />}
                {notionConnecting ? 'Connecting…' : 'Connect to Notion'}
              </button>
              {notionConnectMsg && <p className="text-xs text-red-600">{notionConnectMsg}</p>}
            </div>
          )}
        </div>

        {/* Link audio files */}
        <div className="card p-5">
          <h2 className="font-semibold text-ink mb-1">Link Audio Recordings</h2>
          <p className="text-xs text-ink-muted mb-3">
            Match recorded audio files to existing journal entries so you can play them back. Matches by timestamp — audio files saved within 5 minutes before an entry was created are linked automatically.
          </p>
          <button
            onClick={async () => {
              setLinkingAudio(true)
              setLinkAudioResult('')
              const res = await fetch('/api/backfill-audio', { method: 'POST' })
              const data = await res.json()
              setLinkAudioResult(data.message ?? (data.error ? `Error: ${data.error}` : 'Done'))
              setLinkingAudio(false)
            }}
            disabled={linkingAudio}
            className="btn-secondary text-sm w-full"
          >
            {linkingAudio ? (
              <span className="flex items-center justify-center gap-2">
                <span className="w-4 h-4 border-2 border-ink-subtle border-t-transparent rounded-full animate-spin" />
                Linking…
              </span>
            ) : 'Link audio files'}
          </button>
          {linkAudioResult && (
            <p className="text-sm text-center mt-2 text-ink-muted">{linkAudioResult}</p>
          )}
        </div>

        {/* Categories */}
        <div className="card p-5">
          <div className="flex items-center justify-between mb-1">
            <h2 className="font-semibold text-ink">Categories</h2>
            <button
              onClick={() => { setAddingCat(true); setNewCat({ emoji: '⭐', label: '', value: '' }); setSelectedPreset(COLOR_PRESETS[5]) }}
              className="text-xs btn-secondary py-1 px-2.5"
            >
              + Add
            </button>
          </div>
          <p className="text-xs text-ink-muted mb-4">Rename, re-emoji, or add new categories. Custom ones can be deleted; built-in values are preserved.</p>

          <div className="space-y-2">
            {categories.map((cat, idx) => (
              <div key={cat.value} className="rounded-xl border border-theme overflow-hidden">
                {editingCatIdx === idx && catDraft ? (
                  <div className="p-3 space-y-3 bg-surface-2">
                    <div className="flex gap-2">
                      <div>
                        <label className="text-xs text-ink-muted block mb-1">Emoji</label>
                        <input
                          className="input text-center w-16 text-lg"
                          value={catDraft.emoji}
                          onChange={e => setCatDraft(d => d ? { ...d, emoji: e.target.value } : d)}
                          maxLength={4}
                        />
                      </div>
                      <div className="flex-1">
                        <label className="text-xs text-ink-muted block mb-1">Label</label>
                        <input
                          className="input"
                          value={catDraft.label}
                          onChange={e => setCatDraft(d => d ? { ...d, label: e.target.value } : d)}
                          placeholder="Category name"
                        />
                      </div>
                    </div>
                    {!cat.isDefault && (
                      <div>
                        <label className="text-xs text-ink-muted block mb-1.5">Color</label>
                        <div className="flex flex-wrap gap-1.5">
                          {COLOR_PRESETS.map(p => (
                            <button
                              key={p.id}
                              onClick={() => setCatDraft(d => d ? { ...d, color: p.color, bg: p.bg, dot: p.dot, line: p.line, gradient: p.gradient } : d)}
                              className={`w-6 h-6 rounded-full border-2 ${catDraft.dot} ${catDraft.bg === p.bg ? 'border-ink scale-125' : 'border-transparent hover:scale-110'} transition-transform`}
                            />
                          ))}
                        </div>
                      </div>
                    )}
                    <div className="flex gap-2">
                      <button
                        onClick={async () => {
                          const updated = categories.map((c, i) => i === idx ? catDraft! : c)
                          await saveCategories(updated)
                          setEditingCatIdx(null)
                        }}
                        disabled={catSaving}
                        className="btn-primary text-xs py-1 px-3"
                      >
                        Save
                      </button>
                      <button onClick={() => setEditingCatIdx(null)} className="btn-secondary text-xs py-1 px-3">Cancel</button>
                      {!cat.isDefault && (
                        <button
                          onClick={async () => {
                            if (!confirm(`Delete "${cat.label}"? Existing entries keep this category value.`)) return
                            const updated = categories.filter((_, i) => i !== idx)
                            await saveCategories(updated)
                            setEditingCatIdx(null)
                          }}
                          className="ml-auto text-xs text-red-500 hover:text-red-600"
                        >
                          Delete
                        </button>
                      )}
                    </div>
                  </div>
                ) : (
                  <button
                    className="w-full flex items-center gap-3 px-3 py-2.5 hover:bg-surface-2 transition-colors text-left"
                    onClick={() => { setEditingCatIdx(idx); setCatDraft({ ...cat }) }}
                  >
                    <span className={`inline-flex items-center gap-1 text-xs font-medium px-2 py-0.5 rounded-full border ${cat.bg} ${cat.color}`}>
                      {cat.emoji} {cat.label}
                    </span>
                    {!cat.isDefault && <span className="text-xs text-ink-subtle">custom</span>}
                    <svg className="w-3.5 h-3.5 text-ink-subtle ml-auto" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" />
                    </svg>
                  </button>
                )}
              </div>
            ))}
          </div>

          {/* Add custom category form */}
          {addingCat && (
            <div className="mt-3 p-3 rounded-xl border border-brand-200 bg-brand-50 space-y-3">
              <p className="text-xs font-semibold text-ink-muted">New category</p>
              <div className="flex gap-2">
                <div>
                  <label className="text-xs text-ink-muted block mb-1">Emoji</label>
                  <input
                    className="input text-center w-16 text-lg"
                    value={newCat.emoji ?? ''}
                    onChange={e => setNewCat(n => ({ ...n, emoji: e.target.value }))}
                    maxLength={4}
                  />
                </div>
                <div className="flex-1">
                  <label className="text-xs text-ink-muted block mb-1">Label</label>
                  <input
                    className="input"
                    value={newCat.label ?? ''}
                    onChange={e => setNewCat(n => ({ ...n, label: e.target.value, value: e.target.value.toLowerCase().replace(/\s+/g, '-') }))}
                    placeholder="e.g. Creative Writing"
                  />
                </div>
              </div>
              <div>
                <label className="text-xs text-ink-muted block mb-1.5">Color</label>
                <div className="flex flex-wrap gap-1.5">
                  {COLOR_PRESETS.map(p => (
                    <button
                      key={p.id}
                      onClick={() => setSelectedPreset(p)}
                      title={p.label}
                      className={`w-6 h-6 rounded-full ${p.dot} border-2 ${selectedPreset.id === p.id ? 'border-ink scale-125' : 'border-white hover:scale-110'} transition-transform`}
                    />
                  ))}
                </div>
              </div>
              <div className="flex gap-2">
                <button
                  onClick={async () => {
                    if (!newCat.label?.trim()) return
                    const cat: CategoryConfig = {
                      value: newCat.value || newCat.label!.toLowerCase().replace(/\s+/g, '-'),
                      label: newCat.label!.trim(),
                      emoji: newCat.emoji || '⭐',
                      color: selectedPreset.color,
                      bg: selectedPreset.bg,
                      dot: selectedPreset.dot,
                      line: selectedPreset.line,
                      gradient: selectedPreset.gradient,
                      isDefault: false,
                    }
                    await saveCategories([...categories, cat])
                    setAddingCat(false)
                    setNewCat({ emoji: '⭐', label: '', value: '' })
                  }}
                  disabled={catSaving || !newCat.label?.trim()}
                  className="btn-primary text-xs py-1 px-3"
                >
                  {catSaving ? 'Saving…' : 'Add category'}
                </button>
                <button onClick={() => setAddingCat(false)} className="btn-secondary text-xs py-1 px-3">Cancel</button>
              </div>
            </div>
          )}
        </div>

        <div className="card p-4 bg-amber-50 border-amber-100">
          <p className="text-xs text-amber-700">
            <strong>Security note:</strong> API keys are stored in a local SQLite database on your computer only. They are never sent anywhere except directly to OpenAI and Anthropic.
          </p>
        </div>
      </div>
    </div>
  )
}
