# Changelog

All notable changes to Journal Recorder are recorded here.
Format inspired by [Keep a Changelog](https://keepachangelog.com/en/1.0.0/).

---

## [1.0.2] — 2026-09-30

### Changed — Safety & maintenance cleanup
- **Version control restored** — the web app (`~/Apps/journal-recorder`) is now its own git repo; this repo ignores the `web` symlink. Iterations 22–23 docs committed.
- **Backups** — one-time snapshot at `~/Apps/journal-recorder/.backups/2026-09-30/` (32 entries, integrity OK, 45 audio files); added `scripts/backup.sh` (daily to iCloud Drive, keeps 14) + LaunchAgent.
- **AI models centralized** — web: `src/lib/models.ts` (env-overridable: `JR_MODEL_SUMMARY`, `JR_MODEL_FAST`, `JR_MODEL_TRANSCRIBE`); native: `AIModels.swift`. No model changed yet.

---

## [1.0.1] — 2026-06-23

### Changed — Infrastructure: Auto-start background service
- **Web app relocated** — moved `web/` from `~/Desktop/journal recorder/web` to `~/Apps/journal-recorder` to work around macOS TCC privacy restrictions that block background processes from accessing the Desktop folder. A symlink at the original Desktop path keeps the Xcode project and git repository unaffected.
- **pm2 background service** — registered the web app as a managed pm2 process (`journal-recorder`). The server now starts automatically at login via the existing `pm2.elmaliu.plist` LaunchAgent and restarts itself if it crashes. No terminal window or manual `npm run dev` needed; `http://localhost:3000` is available as soon as you log in.
- **Production mode** — the background service runs `npm start` (Next.js production server) instead of `npm run dev`, which is faster, uses less memory, and is appropriate for a locally-hosted personal app.

---

## [1.0.0] — 2026-05-27

### Added — Iteration 21: Six UX Enhancements
- **Notion sync on overview cards** — Notion icon appears on hover for completed entries when Notion is connected; clicking syncs and refreshes the list without a page reload.
- **Per-bullet inline editing** — hover-visible pencil icon on every bullet opens an inline textarea for that bullet only; the top-level bulk editor is preserved for reordering and adding.
- **Expanded emoji palette + custom emoji** — mood picker grew from 15 to 70+ emojis in five groups (Positive, Reflective, Difficult, Physical, Social); custom emoji input lets users add any Unicode character, stored in `localStorage`, with a per-item remove button.
- **Customizable categories** — new shared `lib/categories.ts` with `DEFAULT_CATEGORIES` and `COLOR_PRESETS`; new `/api/categories` route; Settings page gained a Categories section to rename, recolor, or delete categories and add new ones.
- **Timeline sort toggle + multi-keyword chip search** — oldest/newest toggle in the Timeline header; keyword input replaced with a chip-based multi-keyword filter (press Enter to add, Backspace to remove); matching keywords are highlighted as badges on each card.
- **Look Back history** — new `lookback_history` table; every insight generation is auto-saved; a Previous Sessions panel lists up to 20 items that can be expanded inline or deleted.

---

## [0.9.0] — 2026

### Added — Iteration 20: Tag Clustering with Claude Haiku
- **Cluster API** (`/api/tags/cluster`) — fetches all unique tags, sends them to Claude Haiku for semantic grouping (e.g., "job search", "career" → "Work & Career"), returns clusters with constituent tags and entry counts.
- **Look Back — By Tag mode** — replaced raw tag picker with cluster buttons that show the group name and entry count; hovering reveals constituent tags in a tooltip.
- **Cluster-aware insights** — `/api/insights` accepts `focusType: 'tags'` with an array of tags and a cluster label; queries use a DISTINCT JOIN to avoid counting duplicate entries; the insight card header displays the cluster name.

---

## [0.8.3] — 2026

### Fixed — Iteration 19: Notion Sync Emoji Fix
- Replaced the Memory category icon `✦` (U+2726, decorative symbol) with `✨` (U+2728, emoji) in the Notion sync route — Notion's API validates icons against the official Unicode emoji block and was silently rejecting entries with the decorative symbol.

---

## [0.8.2] — 2026

### Fixed — Iteration 17: Notion Database ID Extraction
- Rewrote `normaliseDatabaseId()` to handle four input formats without error: bare UUID, no-dash UUID, full Notion URL, and slug-prefixed ID.
- Two-step matching: strict 8-4-4-4-12 UUID regex first, then fallback to "any 32 consecutive hex characters" — natural character boundaries (page title letters, slashes) prevent title text from bleeding into the extracted ID.

---

## [0.8.1] — 2026

### Added — Iteration 18: Notion Integration — Connect & Sync
- **Connect route** (`/api/notion/connect`) — stores Notion Bearer token and parent ID in Settings; auto-detects whether the parent is a database or regular page using Notion's API, with graceful fallback.
- **Sync route** (`/api/notion/sync`) — pushes completed entries to Notion as formatted pages with a metadata callout (date, duration, category, language, tags), summary bullets, AI wisdom, and a collapsible raw transcript toggle; supports both single-entry and bulk sync; re-sync deletes old blocks before writing.

---

## [0.8.0] — 2026

### Research — Iteration 16: Notion Integration Planning
- Evaluated Notion vs. Evernote as sync targets; chose Notion for its modern REST API, bearer-token auth, and natural entry-to-page data model.
- Defined architecture: credentials stored in Settings, single-entry and bulk sync flows, last-synced timestamp to detect duplicates.

---

## [0.7.0] — 2026

### Added — Earlier iterations (1–15): Core product
These iterations built the full foundation of Journal Recorder across both the web app and native Swift app.

**Recording & transcription**
- AVFoundation audio capture (16 kHz mono .m4a) on iOS/macOS
- Browser-based audio recording via `MediaRecorder` on web
- OpenAI Whisper API transcription
- Live waveform visualizer during recording

**AI processing pipeline**
- Claude claude-sonnet-4-6 generates a title, structured bullet points, and keywords from each transcript
- `EntryProcessingPipeline` with retry support for failed entries

**Storage**
- SQLite + FTS5 full-text search (native: GRDB.swift; web: `better-sqlite3`)
- Models: `JournalEntry`, `Bullet`, `Tag`, `EntryMedia`, `ProcessingResult`
- Settings table for API keys and integration credentials

**Entry management**
- Entry list with status indicators (processing / complete / failed)
- Entry detail with editable bullet points (`BulletEditorView`)
- Bulk bullet editor: reorder, add, delete
- Tag chips with add/remove
- Mood emoji selection

**Views**
- Record view with tap-to-record / tap-to-stop
- Journal overview (entry cards with category, mood, tag preview)
- Entry detail view
- Timeline view — chronological feed with keyword search
- Calendar view — month grid with per-day entry dots
- Look Back view — AI insights by category or tag, configurable time window
- Settings view — API keys, category customization, Notion credentials

**Native-only**
- iOS app with TabView navigation
- macOS app with NavigationSplitView sidebar
- macOS menu bar `MenuBarExtra` for quick recording without opening the full window
- API keys stored in system Keychain

**Web-only**
- Next.js App Router with server-side SQLite
- Media attachment support (photos/videos on entries)
- Backfill routes for migrating data and audio files

---

[1.0.1]: https://github.com/elmaliu/journal-recorder
[1.0.0]: https://github.com/elmaliu/journal-recorder
[0.9.0]: https://github.com/elmaliu/journal-recorder
[0.8.3]: https://github.com/elmaliu/journal-recorder
[0.8.2]: https://github.com/elmaliu/journal-recorder
[0.8.1]: https://github.com/elmaliu/journal-recorder
[0.8.0]: https://github.com/elmaliu/journal-recorder
[0.7.0]: https://github.com/elmaliu/journal-recorder
