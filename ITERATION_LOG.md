# Journal Recorder — Iteration Log

Each iteration = one conversation with Claude Code. Newest at the top.

## Iteration 23 — Infrastructure: Web App Relocation & Background Service Setup

### Focus
Configured the journal recorder web app to run as an auto-starting background service, overcoming macOS TCC privacy restrictions by relocating the web folder outside the Desktop directory, and updated all documentation to reflect the new setup.

### What We Built

1. **Web app folder relocation** — moved `web/` from `~/Desktop/journal recorder/web` to `~/Apps/journal-recorder` to work around macOS TCC privacy restrictions that prevent background processes from accessing the Desktop folder. Created a symlink at the original Desktop path so the Xcode project, git repository, and development workflow remain unaffected.

2. **pm2 background service setup** — registered the web app as a managed pm2 process named `journal-recorder`:
   - The server now starts automatically at login via the existing `pm2.elmaliu.plist` LaunchAgent
   - Restarts automatically if it crashes
   - No terminal window or manual `npm run dev` needed; the web app is available at `http://localhost:3000` immediately after login

3. **Production mode** — configured the background service to run `npm start` (Next.js production server) instead of `npm run dev`:
   - Faster startup and lower memory usage
   - Appropriate for a locally-hosted personal app running continuously in the background
   - Binaries are pre-built and optimized

4. **Updated documentation**:
   - **CHANGELOG.md** — added new `[1.0.1] — 2026-06-23` entry at the top documenting the infrastructure changes
   - **README.md** — updated "Getting Started — Web App" section with:
     - New "Auto-start (current setup)" subsection explaining the pm2 service and useful commands (`pm2 status`, `pm2 logs`, `pm2 restart`)
     - Kept "Manual start (if needed)" subsection for fresh clones or other machines
     - Updated project structure tree to show `web -> ~/Apps/journal-recorder` as a symlink

### Mistakes Found
- None; all changes were straightforward infrastructure updates with no errors during execution.

### Learnings
- Symlinks allow the git repo to stay in one place while the actual runtime files live elsewhere, solving TCC restrictions without breaking the project structure.
- Running Next.js in production mode as a background service significantly reduces resource usage compared to dev mode, making it suitable for continuous operation.
- Clear documentation of both auto-start (current) and manual setup (fallback) paths helps future troubleshooting and onboarding.

---

---
## Iteration 22 — Project Documentation & Release Preparation

### Focus
Created foundational project documentation and setup files to prepare the journal recorder for public release, including a complete README, changelog, product overview, and gitignore configuration.

### What We Built

1. **`.gitignore`** — comprehensive Git ignore patterns covering:
   - Xcode/Swift artifacts (`xcuserstate`, `DerivedData/`, `.swiftpm/xcode/`)
   - Web build artifacts (`node_modules/`, `.next/`, `.data/`, `.env.local`)
   - Common editor and OS files (`.DS_Store`, `.vscode/`, etc.)

2. **`README.md`** — complete project documentation with:
   - Full feature table for both web and native apps
   - Project structure tree showing directory organization
   - Step-by-step setup instructions for web app and native Swift app
   - Tech stack tables (frontend, backend, mobile frameworks)
   - Privacy model explaining local-first architecture and user's own API keys
   - Instructions for customizing the AI prompt

3. **`CHANGELOG.md`** — semantic versioning changelog using Keep a Changelog format:
   - All 21 iterations mapped to semantic versions (v0.7.0 through v1.0.0)
   - Iterations 1–15 grouped under v0.7.0 as core foundation
   - Detailed entries for iterations 16–21 with links ready for GitHub repo

4. **`PRODUCT.md`** — high-level product overview containing:
   - Value proposition and target user personas
   - Complete feature map organized by workflow stage (Capture → Organize → Explore → Reflect → Edit → Sync)
   - Architecture diagram showing app structure
   - Design principles guiding the project
   - Roadmap ideas for future enhancements

### Mistakes Found
- None; all files were created with correct structure and content on first pass.

### Learnings
- Organizing the changelog by semantic version with grouped v0.7.0 foundation for iterations 1–15 provides clear version history while highlighting recent detailed changes.
- Separating `PRODUCT.md` (strategic overview) from `README.md` (setup & technical) keeps both docs focused and accessible to different audiences.
- `.gitignore` should explicitly exclude build artifacts (`.next/`, `.data/`) and secrets (`.env.local`) to prevent accidental commits of sensitive or large generated files.

---
---
## Iteration 21 — Six UX Enhancements

### What We Built

1. **Notion sync on overview cards** (`src/app/journal/page.tsx`) — `EntryCard` now accepts `notionConnected`, `onSync` props; when Notion is connected and an entry is completed, a Notion icon appears on hover in the card footer alongside Delete. `JournalPage` loads `notionConnected` once on mount and handles the sync + list refresh.

2. **Per-bullet inline editing** (`src/app/journal/[id]/page.tsx`) — Replaced the non-clickable `✎` indicator (which appeared only on previously-edited bullets and was confusing) with a hover-visible pencil icon on every bullet. Clicking it opens an inline textarea for just that bullet with Save/Cancel. The top-level "Edit" button (full BulletEditor for reordering/adding/deleting) is preserved.

3. **Expanded emoji palette + custom emoji** (`src/lib/moods.ts`, `[id]/page.tsx`) — `MOOD_EMOJIS` grew from 15 to 70+ emojis organised into 5 groups (Positive, Reflective, Difficult, Physical, Social). The mood picker now renders grouped sections. A custom emoji input at the bottom lets users paste any Unicode emoji/symbol/kaomoji; custom entries are stored in `localStorage` and appear in a "Custom" section with an ✕ remove button.

4. **Customizable categories** (`src/lib/categories.ts` new, `src/app/api/categories/route.ts` new, `src/app/settings/page.tsx`) — Extracted all category config to a shared `lib/categories.ts` with `DEFAULT_CATEGORIES` and `COLOR_PRESETS`. A new `/api/categories` GET/POST endpoint reads/writes customizations from the `settings` table. The Settings page gained a **Categories** section: click any category to rename its label or emoji; add new custom categories with a name, emoji, and color theme picker (12 colors); delete custom categories. All pages load categories dynamically on mount and fall back to defaults instantly.

5. **Timeline sort toggle + multi-keyword chip search** (`src/app/timeline/page.tsx`) — Added a "Oldest first / Newest first" toggle button in the header. The single keyword input became a chip-based multi-keyword search: type a word and press Enter to add it as a colored chip; the timeline shows entries matching ANY chip with matching keyword badges on each card. Backspace on empty input removes the last chip.

6. **Look Back history** (`src/app/api/lookback-history/route.ts` new, `src/lib/db.ts`, `journal/page.tsx`) — Added a `lookback_history` DB table. After every successful insight generation the result is auto-saved (focus label, period, analysis, entry count, timestamp). A **Previous sessions** panel at the top of Look Back shows up to 20 history items; clicking one expands the saved analysis inline without regenerating; an ✕ button deletes the item. The empty state now only shows the telescope prompt when there is no history.

### Mistakes Found
- `LookbackHistoryItem.focus_type` was typed as `'category' | 'tags'` but the inline object literal inferred `string`, causing a TS error; fixed by extracting to a typed `const newItem: LookbackHistoryItem`.
- Calendar dot used non-null assertion on `catMeta()` return; replaced with optional chaining + fallback.

### Learnings
- Extracting a shared `lib/categories.ts` (pure constants, no DB imports) lets both server routes and client components import the same config without circular dependencies.
- Grouped mood emojis (`MOOD_GROUPS`) can be added alongside the existing flat `MOOD_EMOJIS` export without breaking existing code.
- `localStorage` is a clean, zero-API solution for device-local customisations (custom moods) that don't need to sync.

---
## Iteration 20 — Tag Clustering with Claude Haiku
**Focus (plain English):** Users can now group related tags semantically using Claude Haiku in the Look Back view. When switching to "By tag" mode, the app calls an API to group tags into meaningful clusters (e.g., "Work & Career" for job-related tags), displays the clusters as button groups with entry counts, and selecting a cluster generates insights about all entries with any tag in that group.

### What We Built
- **Cluster API route** (`src/app/api/tags/cluster/route.ts`) — GET handler that:
  - Fetches all unique tag names from completed entries
  - Sends tags to Claude Haiku with a prompt to group them semantically (e.g., "job search", "job-hunt", "career" → "Work & Career")
  - Returns an array of clusters with `{ name, tags: string[], entryCount }` where `entryCount` is the number of distinct entries containing any tag in that cluster
  - Handles edge cases: no tags, API failures, returns empty array gracefully
- **Look Back UI changes** (`src/app/journal/page.tsx`) — replaced tag-focused state (`lbTag`, `topTags`) with cluster-based state (`clusters`, `clustersLoading`, `selectedCluster`):
  - Added `useEffect` that fires `/api/tags/cluster` whenever switching to "By tag" mode — shows a spinner ("Grouping your tags…") while Claude groups
  - Cluster buttons display the group name (e.g. "Work & Career") with the entry count badge, and hovering reveals the constituent tags in a tooltip
  - Selecting a cluster clears previous analysis and prepares for insight generation
- **Insights endpoint refactor** (`src/app/api/insights/route.ts`) — added support for tag-cluster-based insights:
  - Now accepts `{ focusType: 'tags', focusTags: [...], focusLabel: 'Work & Career', period }` in addition to the existing `{ focusType: 'category', ... }`
  - For tag clusters, queries all entries matching ANY tag in the cluster using a DISTINCT JOIN query (avoids duplicates when an entry has multiple tags from the same cluster)
  - Passes `focusLabel` (the cluster name) to Claude and uses it in the insights card header instead of listing individual tags
- **Generate insights flow** — when user clicks "Generate insights" with a cluster selected:
  - Fetches entries for all tags in the cluster within the selected time window
  - Sends `{ focusType: 'tags', focusTags: [...], focusLabel: 'Work & Career' }` to insights API
  - Insights card header displays the cluster name instead of raw tag list, e.g. "Work & Career — your evolution"

### Mistakes Found
- Initial insights route assumed a single `focusValue` parameter; had to refactor to support both `focusValue` (for categories) and `focusTags` + `focusLabel` (for clusters) in a union-like pattern
- *(No blocking errors during build; feature wired correctly end-to-end)*

### Learnings
- Using Claude Haiku for client-side tagging classification (rather than hardcoding a taxonomy) is fast enough for real-time UX — the API call + semantic grouping takes <1s and provides much smarter groupings than manual curation
- Semantic clustering enables "fuzzy" entry retrieval — matching ANY tag in a cluster rather than requiring an exact tag name gives users richer insights without asking them to be precise when tagging
- UI state management for clusters (separate from raw tags) keeps the concept clean: users think in terms of "groups" not "tag arrays", and the visual hierarchy (cluster button → constituent tags in tooltip) makes the clustering logic transparent

---
## Iteration 19 — Notion Sync Emoji Fix
**Focus (plain English):** Notion's API was rejecting the callout icon on synced entries because `✦` (decorative symbol) isn't classified as a proper emoji in Unicode, while `✨` (sparkles emoji) is. We fixed the Memory category emoji to use a valid Unicode emoji instead.

### What We Built
- **Emoji validation fix** (`src/app/api/notion/sync/route.ts`) — changed the Memory category emoji from `✦` (U+2726, decorative symbol) to `✨` (U+2728, sparkles emoji) in the `CATEGORY_META` object (line 20); Notion's API validates icons against the official Unicode emoji block, causing the original symbol to be rejected during page creation

### Mistakes Found
- The emoji `✦` was rendering fine in browsers and markdown, but Notion's API rejects it because it's not in the official Unicode emoji specification — only proper emoji characters pass validation

### Learnings
- Emoji validation in APIs is stricter than display — what looks like an emoji in a browser or markdown may not be valid in upstream services; always verify that emoji are in the official Unicode emoji block (Category So → emoji plane) when designing integrations
- A single character substitution can unblock a whole feature — sync was silently failing on every entry until the emoji was changed

---
## Iteration 18 — Notion Integration: Connect & Sync Routes
**Focus (plain English):** Users can now sync journal entries to their Notion workspace. We created two new API routes: one to securely store a Notion Bearer token and parent ID (either a database or regular page), and another to push completed journal entries to Notion as formatted child pages, supporting both database and page parents with automatic fallback when connecting to a page ID.

### What We Built
- **Connect route** (`src/app/api/notion/connect/route.ts`) — POST handler that:
  - Accepts a Notion Bearer token from user input
  - Accepts a parent ID (could be a database or page)
  - Tries the database API first; if Notion responds with "this is a page not a database", falls back to the page API
  - Stores `notion_token`, `notion_parent_id`, and `notion_parent_type` ('database' or 'page') in Settings
  - Returns clear error messages if token is invalid or parent doesn't exist
- **Sync route** (`src/app/api/notion/sync/route.ts`) — POST handler that:
  - Retrieves token and parent info from Settings
  - Supports both single-entry sync (`entryId` param) and bulk sync (`all: true`)
  - For each entry, builds rich Notion blocks including: metadata callout (date, duration, category, language, tags), summary bullets, AI wisdom, and raw transcript in a collapsible toggle
  - Creates new Notion page under the parent (database or page), or updates existing page if already synced
  - Deletes old page contents before re-syncing to avoid stale block duplication
  - Returns sync count and errors for bulk operations
- **Dual parent support** — both routes now detect `parentType` from Settings:
  - `parentType === 'database'` → parent field is `{ database_id: parentId }`
  - `parentType === 'page'` → parent field is `{ page_id: parentId }`
  - Allows users to paste either a database ID or regular page ID during setup

### Mistakes Found
- Initial sync route assumed `databaseId` parameter; refactored to use generic `parentId` + `parentType` pattern so the same code path handles both database and page parents
- Notion page create API requires either `{ database_id }` or `{ page_id }` in parent field (mutually exclusive) — had to add conditional parent builder logic

### Learnings
- Notion's REST API supports both database children (structured properties) and page children (unstructured content) with the same `/pages` endpoint, just different parent field names — a subtle detail in the API docs
- Wrapping API integrations with two-stage connection (try strict type first, fall back to generic type) makes the UX simpler than asking users to choose database vs page before connecting
- Rich block formatting (callouts, toggles, metadata) creates much more readable entry archives in Notion than plain text, justifying the extra client-side building logic

---
## Iteration 17 — Notion Database ID Extraction Fix
**Focus (plain English):** Users pasting Notion database IDs from various formats (full URLs, slugs, UUIDs) into the Settings were having them rejected or mangled. The ID extraction logic was stripping dashes and checking if the result was exactly 32 characters, but page titles in Notion slugs added extra characters, causing valid IDs to be rejected or partially sent. We rewrote the extraction to find the first run of 32 consecutive hex characters anywhere in the input string, treating dashes and non-hex letters as natural delimiters.

### What We Built
- **Improved `normaliseDatabaseId()` function** (`src/app/api/notion/connect/route.ts`) — now accepts four input formats without error:
  - Bare UUID: `abcdef12-3456-7890-abcd-ef1234567890`
  - No dashes: `abcdef1234567890abcdef1234567890`
  - Notion URL: `https://www.notion.so/My-Workspace/My-Page-abcdef1234567890abcdef1234567890`
  - Slug only: `My-Page-Title-abcdef1234567890abcdef1234567890`
- **Two-step matching strategy** — first tries matching a properly formatted UUID (8-4-4-4-12 hex pattern), then falls back to finding any 32 consecutive hex characters in the raw string, reformatting to UUID standard
- **Non-hex delimiters as feature** — page titles, dashes, slashes, and other non-hex characters naturally prevent title text from bleeding into the extracted ID, eliminating the old over-length rejection problem

### Mistakes Found
- **Root cause bug** — original logic stripped all dashes then checked if exactly 32 chars remained; when users pasted `Audio-Journal-35100b7e1bad8035a6abcdef12345678`, stripping dashes gave `AudioJournal35100b7e…` (longer than 32), so it fell through and rejected the input or sent the mangled string to Notion

### Learnings
- Regex matching for "32 hex characters in a row" is simpler and more robust than strip-and-check logic — natural character boundaries (dashes, non-hex letters) act as free delimiters without special handling
- Two-phase matching (strict UUID format first, fallback to any hex run) handles the most common user inputs (pasting from Notion URLs or Settings export) without requiring multiple error messages
- Testing with real Notion URL formats and slug patterns should happen early — Notion's page URLs include the title slug before the ID, a detail easily missed in happy-path testing

---
## Iteration 16 — Notion Sync Planning & Architecture Review
**Focus (plain English):** User requested the ability to sync journal entries to Notion or Evernote. We evaluated both platforms' APIs and integration patterns to determine which was the better starting point. Notion offers a simpler, modern REST API with bearer-token auth and a natural database model that maps directly to journal entries; Evernote uses legacy OAuth and a custom XML format (ENML) which would require significantly more implementation work.

### What We Built
- **Platform comparison analysis** — researched and evaluated Notion vs Evernote integration requirements:
  - **Notion** — REST API v1.0, simple bearer-token authentication (store token + database ID in Settings), native database model where each entry becomes a page with properties (category, tags, mood, date, transcript), straightforward JSON request/response
  - **Evernote** — legacy OAuth 1.0a flow, ENML (Evernote Markup Language) XML format for note content, more complex property mapping, deprecated endpoints
- **Recommended Notion as first implementation** — cleaner API surface, no OAuth dance, entry-to-page mapping is natural, enables faster iteration and testing
- **Architecture sketch for Notion sync** — proposed storing integration credentials in Settings, implementing "Sync to Notion" button per-entry or bulk sync, persisting last-synced timestamp to avoid duplicates

### Mistakes Found
- *(None — analysis stage, no code changes)*

### Learnings
- Modern APIs (Notion's REST v1.0) are significantly easier to integrate than legacy systems (Evernote's OAuth 1.0a + ENML), even for initially small complexity differences; time-to-first-success is dramatically shorter with Notion
- Building integrations with native property models (Notion pages ↔ journal entries) aligns implementation with the platform's data model, reducing impedance mismatch and custom mapping logic
- Integration architecture should store credentials securely in Settings and support both single-entry and bulk operations to give users flexible sync workflows

---
