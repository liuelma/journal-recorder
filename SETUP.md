# Journal Recorder — Setup Guide

## Prerequisites

- Xcode 15+
- [XcodeGen](https://github.com/yonaskolb/XcodeGen): `brew install xcodegen`
- API keys:
  - [OpenAI](https://platform.openai.com/api-keys) (for Whisper transcription)
  - [Anthropic](https://console.anthropic.com/) (for Claude summarization)

---

## 1. Generate the Xcode project

```bash
cd ~/Desktop/journal\ recorder
xcodegen generate
open JournalRecorder.xcodeproj
```

---

## 2. Resolve Swift Package dependencies

In Xcode: **File → Packages → Resolve Package Versions**

This downloads GRDB.swift automatically.

---

## 3. Add your API keys

Run the iOS simulator or macOS app, go to the **Settings** tab, and paste in your:
- OpenAI API key (`sk-...`)
- Anthropic API key (`sk-ant-...`)

Keys are stored securely in the system Keychain.

---

## Project Structure

```
journal recorder/
├── JournalCore/            ← Shared Swift Package (all business logic)
│   ├── Package.swift
│   └── Sources/JournalCore/
│       ├── Models/         JournalEntry, Bullet, Tag, ProcessingResult
│       ├── Database/       AppDatabase (SQLite + FTS5), JournalRepository
│       ├── Services/       AudioService, WhisperService, ClaudeService,
│       │                   KeychainService, EntryProcessingPipeline
│       └── ViewModels/     RecordingViewModel, JournalViewModel
├── iOS/                    ← iOS app target
│   ├── JournalRecorderApp.swift
│   └── Views/
│       ├── ContentView.swift          (TabView root)
│       ├── Recording/                 RecordingView, WaveformView
│       ├── Entries/                   SummaryListView, EntryDetailView,
│       │                              EntryRowView, BulletEditorView, TagChipView
│       └── Settings/                  SettingsView
├── macOS/                  ← macOS app target
│   ├── JournalRecorderMacApp.swift    (NavigationSplitView + MenuBarExtra)
│   └── Views/                         macOSContentView, macOSSidebarView,
│                                       RecordingPanelView
├── project.yml             ← XcodeGen config
└── SETUP.md
```

---

## How the pipeline works

```
[Record] → AVFoundation (.m4a, 16kHz mono)
         → Whisper API (transcription)
         → Claude claude-sonnet-4-6 (title + bullets + keywords as JSON)
         → SQLite + FTS5 (stored locally)
         → SwiftUI list updates
```

---

## Features

| Feature | Where |
|---|---|
| Audio recording | `AudioService.swift` |
| Live waveform | `WaveformView.swift` |
| Transcription | `WhisperService.swift` |
| Smart bullets + title + keywords | `ClaudeService.swift` — edit the `systemPrompt` to tune |
| Editable bullets | `BulletEditorView.swift` + `EntryDetailView.swift` |
| Full-text search | `JournalRepository.search()` using SQLite FTS5 |
| Retry failed entries | "Retry" button in `EntryDetailView`, calls `EntryProcessingPipeline.retry()` |
| macOS menu bar quick-record | `MenuBarExtra` in `JournalRecorderMacApp.swift` |

---

## Tuning the AI prompt

Open `JournalCore/Sources/JournalCore/Services/ClaudeService.swift` and edit `systemPrompt`
to adjust how bullet points are generated, how many keywords are extracted, or the title style.
