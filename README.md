# Journal Recorder

A private, AI-powered voice journaling app. Speak your thoughts — Journal Recorder transcribes them, distills them into structured bullet points, and surfaces patterns and insights over time.

Available as a **web app** (Next.js, runs locally in your browser) and a **native app** (SwiftUI for iOS 17+ and macOS 14+).

---

## Features

| Feature | Description |
|---|---|
| Voice recording | Tap record, speak naturally, tap stop |
| AI transcription | OpenAI Whisper converts audio to text |
| Smart summaries | Claude AI generates a title, bullet points, and keywords |
| Tags & moods | Tag entries and log your emotional state with 70+ emojis |
| Custom categories | Rename, recolor, and add your own entry categories |
| Full-text search | Instant keyword search across all entries |
| Multi-keyword chip search | Filter with multiple keywords simultaneously |
| Timeline view | Chronological feed with oldest/newest sort and chip-based filtering |
| Calendar view | Visual month calendar with per-day entry dots |
| Look Back | AI-generated insights across a time window, by category or tag cluster |
| Tag clustering | Claude Haiku semantically groups related tags into themes |
| Look Back history | Saved insight sessions — revisit without regenerating |
| Per-bullet editing | Inline edit any individual bullet point |
| Notion sync | Push completed entries to a Notion database or page |
| macOS menu bar | Quick-record from the menu bar without opening the full app |

---

## Project Structure

```
journal recorder/           # git repo lives here (~/Desktop/journal recorder)
├── JournalCore/            # Shared Swift Package — all business logic
│   └── Sources/JournalCore/
│       ├── Models/         # JournalEntry, Bullet, Tag, ProcessingResult
│       ├── Database/       # SQLite + FTS5 via GRDB.swift
│       ├── Services/       # AudioService, WhisperService, ClaudeService, Keychain
│       └── ViewModels/     # RecordingViewModel, JournalViewModel
├── iOS/                    # iOS app target (SwiftUI)
│   └── Views/              # Recording, Entries, Settings
├── macOS/                  # macOS app target (NavigationSplitView + MenuBarExtra)
│   └── Views/
├── web -> ~/Apps/journal-recorder   # symlink — actual files at ~/Apps/journal-recorder
│   └── src/
│       ├── app/            # Pages + API routes
│       │   ├── record/     # Recording page
│       │   ├── journal/    # Entry list + detail
│       │   ├── timeline/   # Chronological timeline
│       │   ├── calendar/   # Month calendar view
│       │   ├── settings/   # API keys, categories, Notion
│       │   └── api/        # REST API routes
│       ├── components/     # BulletEditor, WaveformVisualizer, Navigation, TagChip
│       └── lib/            # db.ts, types.ts, categories.ts, moods.ts, theme.tsx
├── project.yml             # XcodeGen config (generates .xcodeproj)
├── SETUP.md                # Native app setup guide
└── CHANGELOG.md
```

---

## Getting Started — Web App

The web app runs entirely on your machine. No account or deployment needed.

### Prerequisites
- Node.js 18 or later ([nodejs.org](https://nodejs.org) — choose LTS)
- OpenAI API key ([platform.openai.com/api-keys](https://platform.openai.com/api-keys))
- Anthropic API key ([console.anthropic.com](https://console.anthropic.com))

### Auto-start (current setup)

The web app is configured as a **pm2 background service** that starts automatically at login. No terminal needed — just open [http://localhost:3000](http://localhost:3000) in your browser.

The service is managed by pm2 via the `pm2.elmaliu.plist` LaunchAgent. Useful commands:

```bash
pm2 status                        # check if journal-recorder is running
pm2 logs journal-recorder         # view server logs
pm2 restart journal-recorder      # restart after code changes
```

The web app files live at `~/Apps/journal-recorder` (symlinked as `web/` inside this repo). The Desktop repo folder, Xcode project, and git history are all unaffected.

### Manual start (if needed)

If you ever need to run it manually (e.g., after a fresh clone or on a different machine):

```bash
cd ~/Apps/journal-recorder        # or: cd "journal recorder/web"
npm install
npm run build
npm start
```

Then open [http://localhost:3000](http://localhost:3000).

### Add API keys

Go to **Settings** in the app and paste your OpenAI and Anthropic keys. They are stored in the local SQLite database and never leave your machine.

### Optional — Notion sync

1. Create an [internal Notion integration](https://www.notion.so/my-integrations) and copy the Bearer token.
2. Share a Notion database or page with your integration.
3. In **Settings → Notion**, paste the token and the database/page ID (or URL).
4. Use the Notion icon on any completed entry to sync it.

---

## Getting Started — Native App (iOS / macOS)

### Prerequisites
- Xcode 15+
- [XcodeGen](https://github.com/yonaskolb/XcodeGen): `brew install xcodegen`
- OpenAI API key
- Anthropic API key

### Build & run

```bash
cd "journal recorder"
xcodegen generate
open JournalRecorder.xcodeproj
```

In Xcode: **File → Packages → Resolve Package Versions** to download GRDB.swift.

Select a simulator or your device and press Run. Go to the **Settings** tab and add your API keys — they are stored in the system Keychain.

---

## Tech Stack

### Web app
| Layer | Technology |
|---|---|
| Framework | Next.js 16 (App Router) |
| Language | TypeScript |
| Styling | Tailwind CSS |
| Database | SQLite (via `better-sqlite3`) + WAL mode |
| Transcription | OpenAI Whisper API |
| AI summaries | Anthropic Claude claude-sonnet-4-6 |
| Tag clustering | Anthropic Claude Haiku |

### Native app
| Layer | Technology |
|---|---|
| UI | SwiftUI |
| Targets | iOS 17+, macOS 14+ |
| Database | SQLite + FTS5 via [GRDB.swift](https://github.com/groue/GRDB.swift) |
| Audio | AVFoundation (16 kHz mono .m4a) |
| Transcription | OpenAI Whisper API |
| AI summaries | Anthropic Claude claude-sonnet-4-6 |
| Secrets | System Keychain |

---

## API Keys & Privacy

Journal Recorder never stores API keys in source code or uploads them anywhere. All journal data stays on your local machine (SQLite file for web, Core Data + Keychain for native). API calls go only to OpenAI (transcription) and Anthropic (summarization / insights) using your own keys, billed at their standard rates.

---

## Tuning the AI Prompt

**Web:** Edit the system prompt in `web/src/app/api/process/route.ts`.

**Native:** Edit `systemPrompt` in `JournalCore/Sources/JournalCore/Services/ClaudeService.swift`.

Adjust bullet count, summary style, keyword extraction, or language to match your journaling preferences.

---

## License

Personal / educational use. No warranty.
