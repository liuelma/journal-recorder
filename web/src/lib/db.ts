import { DatabaseSync } from 'node:sqlite'
import path from 'path'
import fs from 'fs'

const DB_DIR = path.join(process.cwd(), '.data')
const DB_PATH = path.join(DB_DIR, 'journal.db')

let _db: DatabaseSync | null = null

export function getDb(): DatabaseSync {
  if (_db) return _db

  fs.mkdirSync(DB_DIR, { recursive: true })
  _db = new DatabaseSync(DB_PATH)
  _db.exec('PRAGMA journal_mode = WAL')
  _db.exec('PRAGMA foreign_keys = ON')

  migrate(_db)
  return _db
}

function migrate(db: DatabaseSync) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS entries (
      id              TEXT PRIMARY KEY,
      title           TEXT NOT NULL DEFAULT '',
      raw_transcript  TEXT NOT NULL DEFAULT '',
      audio_file_path TEXT,
      audio_duration  REAL,
      created_at      TEXT NOT NULL,
      updated_at      TEXT NOT NULL,
      is_processed    TEXT NOT NULL DEFAULT 'pending',
      processing_error TEXT,
      category        TEXT,
      language        TEXT,
      advice          TEXT
    );

    CREATE TABLE IF NOT EXISTS bullets (
      id         TEXT PRIMARY KEY,
      entry_id   TEXT NOT NULL REFERENCES entries(id) ON DELETE CASCADE,
      content    TEXT NOT NULL,
      position   INTEGER NOT NULL,
      is_edited  INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS tags (
      id   TEXT PRIMARY KEY,
      name TEXT NOT NULL UNIQUE COLLATE NOCASE
    );

    CREATE TABLE IF NOT EXISTS entry_tags (
      entry_id TEXT NOT NULL REFERENCES entries(id) ON DELETE CASCADE,
      tag_id   TEXT NOT NULL REFERENCES tags(id) ON DELETE CASCADE,
      PRIMARY KEY (entry_id, tag_id)
    );

    CREATE TABLE IF NOT EXISTS settings (
      key   TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS entry_media (
      id         TEXT PRIMARY KEY,
      entry_id   TEXT NOT NULL REFERENCES entries(id) ON DELETE CASCADE,
      media_type TEXT NOT NULL,
      filename   TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS daily_moods (
      date       TEXT PRIMARY KEY,
      emojis     TEXT NOT NULL DEFAULT '[]',
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS lookback_history (
      id          TEXT PRIMARY KEY,
      focus_type  TEXT NOT NULL,
      focus_label TEXT NOT NULL,
      focus_value TEXT,
      period      TEXT NOT NULL,
      analysis    TEXT NOT NULL,
      entry_count INTEGER NOT NULL DEFAULT 0,
      created_at  TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_entries_created_at    ON entries(created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_bullets_entry_id      ON bullets(entry_id, position);
    CREATE INDEX IF NOT EXISTS idx_entry_tags_entry      ON entry_tags(entry_id);
    CREATE INDEX IF NOT EXISTS idx_entry_media_entry     ON entry_media(entry_id);
    CREATE INDEX IF NOT EXISTS idx_lookback_history_time ON lookback_history(created_at DESC);
  `)

  // Add columns to existing DBs that pre-date this migration
  for (const col of ['category', 'language', 'advice', 'notion_page_id']) {
    try { db.exec(`ALTER TABLE entries ADD COLUMN ${col} TEXT`) } catch { /* already exists */ }
  }

  try {
    db.exec(`
      CREATE VIRTUAL TABLE IF NOT EXISTS entries_fts USING fts5(
        entry_id UNINDEXED,
        title,
        raw_transcript,
        bullets_text,
        tags_text,
        tokenize='porter unicode61'
      );
    `)
  } catch {
    // FTS5 not available; search will fall back to LIKE
  }
}

// ─── Settings helpers ────────────────────────────────────────────────────────

const ENV_FALLBACKS: Record<string, string> = {
  openai_key: 'OPENAI_API_KEY',
  anthropic_key: 'ANTHROPIC_API_KEY',
}

export function getSetting(key: string): string | null {
  const db = getDb()
  const row = db.prepare('SELECT value FROM settings WHERE key = ?').get(key) as { value: string } | undefined
  if (row?.value) return row.value
  const envVar = ENV_FALLBACKS[key]
  return (envVar && process.env[envVar]) ? process.env[envVar]! : null
}

export function setSetting(key: string, value: string) {
  getDb().prepare('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)').run(key, value)
}

// ─── FTS sync ────────────────────────────────────────────────────────────────

export function syncFts(db: DatabaseSync, entryId: string) {
  const entry = db.prepare('SELECT * FROM entries WHERE id = ?').get(entryId) as { title: string; raw_transcript: string } | undefined
  if (!entry) return

  const bullets = db.prepare('SELECT content FROM bullets WHERE entry_id = ? ORDER BY position').all(entryId) as unknown as { content: string }[]
  const tags = db.prepare(
    'SELECT t.name FROM tags t JOIN entry_tags et ON et.tag_id = t.id WHERE et.entry_id = ?'
  ).all(entryId) as unknown as { name: string }[]

  try {
    db.prepare('DELETE FROM entries_fts WHERE entry_id = ?').run(entryId)
    db.prepare(`
      INSERT INTO entries_fts (entry_id, title, raw_transcript, bullets_text, tags_text)
      VALUES (?, ?, ?, ?, ?)
    `).run(
      entryId,
      entry.title,
      entry.raw_transcript,
      bullets.map((b: { content: string }) => b.content).join(' '),
      tags.map((t: { name: string }) => t.name).join(' ')
    )
  } catch { /* FTS not available */ }
}
