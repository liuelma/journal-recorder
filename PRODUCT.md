# Journal Recorder — Product Summary

## What it is

Journal Recorder is a private, AI-powered voice journaling app. You speak; it listens, transcribes, and turns your words into structured notes. Over time it helps you see patterns, revisit themes, and understand how your thinking evolves.

The app is built for personal use and runs entirely on your own machine — no cloud account, no subscription, no data sent anywhere except to OpenAI (transcription) and Anthropic (summarization) via your own API keys.

---

## Who it's for

Anyone who thinks better out loud than on paper — but still wants the clarity of written notes. Particularly useful for:

- People who do daily reflection or mood tracking
- Professionals processing decisions and ideas
- Anyone building a personal knowledge base from their own spoken thoughts

---

## Core value proposition

| Problem | How Journal Recorder solves it |
|---|---|
| Voice notes are hard to search or revisit | Whisper turns audio into text; Claude distills it into bullets and keywords |
| Written journaling feels slow | Speaking is faster; AI does the structuring for you |
| It's hard to see patterns over time | Look Back surfaces insights across weeks or months with one click |
| Related tags scatter across entries | Tag clustering groups semantically related topics automatically |
| Journals live in a silo | Notion sync pushes entries into your existing knowledge system |

---

## Feature Map

### Capture
- Browser or native audio recording
- Live waveform feedback
- Automatic transcription via OpenAI Whisper
- Claude AI generates title, bullet points, and keywords
- Mood emoji + tags added at capture time or after

### Organize
- Categories with custom names, emoji, and color themes
- Tags (free-form, multi-value)
- 70+ mood emojis organized by group + custom emoji support
- Media attachments (photos / video) on web

### Explore
- **Journal overview** — card list with category, mood, tag preview
- **Timeline** — chronological feed, multi-keyword chip filter, sort direction toggle
- **Calendar** — month view with per-day entry dots
- **Full-text search** — instant across all transcripts and bullets

### Reflect
- **Look Back** — AI-generated insight essay for any time window (last 7 / 30 / 90 days or custom), focused on a single category or a semantically grouped tag cluster
- **Tag clustering** — Claude Haiku groups related tags (e.g., "job search", "job-hunt", "career" → "Work & Career") so insights span related ideas without exact-match filtering
- **Look Back history** — every insight session is saved; revisit without regenerating

### Edit & refine
- Per-bullet inline editing (click pencil on any bullet)
- Bulk bullet editor: reorder, add, delete
- Retry pipeline for failed transcription or AI processing

### Sync
- **Notion** — push entries as formatted Notion pages (rich blocks: metadata callout, bullets, AI wisdom, collapsible transcript); supports database and page parents; single-entry or bulk sync

### Settings
- API key management (OpenAI + Anthropic)
- Category customization (rename, recolor, add custom, delete)
- Notion integration credentials

---

## Architecture

```
[Audio] → Whisper API → [Transcript]
                              ↓
                       Claude claude-sonnet-4-6
                              ↓
               [Title + Bullets + Keywords + Tags]
                              ↓
                          SQLite
                    ↙           ↘
           Web (Next.js)     Native (SwiftUI)
```

### Web app
Next.js 16 App Router + TypeScript + Tailwind CSS. SQLite via `better-sqlite3` runs server-side — no external database. API routes handle all AI calls server-side so keys never touch the browser.

### Native app
SwiftUI for iOS 17+ and macOS 14+. Shared business logic in `JournalCore` Swift Package (GRDB.swift for SQLite, AVFoundation for audio). API keys in system Keychain. macOS app includes a MenuBarExtra for quick recording from the menu bar.

---

## Design principles

- **Local-first** — all data lives on your device; no account required
- **Private by default** — API calls use your own keys; no telemetry
- **Low friction to capture** — tap record, speak, stop; AI handles the rest
- **Progressive depth** — basic journaling works immediately; Look Back, clustering, and Notion sync reward sustained use
- **AI as assistant, not author** — bullets summarize what you said; editing is always available

---

## Roadmap ideas

- Search by mood or date range
- Export to Markdown / PDF
- Weekly digest email (self-hosted)
- Evernote sync
- Streak and habit tracking
- Widget for iOS home screen quick-record
