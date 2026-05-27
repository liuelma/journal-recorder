import Foundation
import GRDB

public final class AppDatabase {
    public static let shared = AppDatabase()

    private let dbPool: DatabasePool

    private init() {
        let appSupportURL = try! FileManager.default.url(
            for: .applicationSupportDirectory,
            in: .userDomainMask,
            appropriateFor: nil,
            create: true
        )
        let dbDir = appSupportURL.appendingPathComponent("JournalRecorder", isDirectory: true)
        try! FileManager.default.createDirectory(at: dbDir, withIntermediateDirectories: true)
        let dbURL = dbDir.appendingPathComponent("journal.sqlite")

        var config = Configuration()
        config.foreignKeysEnabled = true
        dbPool = try! DatabasePool(path: dbURL.path, configuration: config)

        try! runMigrations()
    }

    public var pool: DatabasePool { dbPool }

    private func runMigrations() throws {
        var migrator = DatabaseMigrator()

        migrator.registerMigration("v1_initial") { db in
            // entries
            try db.create(table: "entries") { t in
                t.column("id", .text).primaryKey()
                t.column("title", .text).notNull().defaults(to: "")
                t.column("raw_transcript", .text).notNull().defaults(to: "")
                t.column("audio_file_path", .text)
                t.column("audio_duration", .double)
                t.column("created_at", .datetime).notNull()
                t.column("updated_at", .datetime).notNull()
                t.column("is_processed", .integer).notNull().defaults(to: 0)
                t.column("processing_error", .text)
            }

            // bullets
            try db.create(table: "bullets") { t in
                t.column("id", .text).primaryKey()
                t.column("entry_id", .text).notNull()
                    .references("entries", onDelete: .cascade)
                t.column("content", .text).notNull()
                t.column("position", .integer).notNull()
                t.column("is_edited", .boolean).notNull().defaults(to: false)
                t.column("created_at", .datetime).notNull()
                t.column("updated_at", .datetime).notNull()
            }

            // tags
            try db.create(table: "tags") { t in
                t.column("id", .text).primaryKey()
                t.column("name", .text).notNull().unique(onConflict: .ignore).collate(.nocase)
            }

            // entry_tags join
            try db.create(table: "entry_tags") { t in
                t.column("entry_id", .text).notNull()
                    .references("entries", onDelete: .cascade)
                t.column("tag_id", .text).notNull()
                    .references("tags", onDelete: .cascade)
                t.primaryKey(["entry_id", "tag_id"])
            }

            // FTS5 virtual table for full-text search
            try db.create(virtualTable: "entries_fts", using: FTS5()) { t in
                t.column("entry_id")
                t.column("title")
                t.column("raw_transcript")
                t.column("bullets_text")
                t.column("tags_text")
                t.tokenizer = .unicode61()
            }

            // Indexes
            try db.create(index: "idx_entries_created_at", on: "entries", columns: ["created_at"])
            try db.create(index: "idx_bullets_entry_id", on: "bullets", columns: ["entry_id", "position"])
            try db.create(index: "idx_entry_tags_entry", on: "entry_tags", columns: ["entry_id"])
            try db.create(index: "idx_entry_tags_tag", on: "entry_tags", columns: ["tag_id"])
        }

        migrator.registerMigration("v2_category_language_media") { db in
            try db.alter(table: "entries") { t in
                t.add(column: "category", .text)
                t.add(column: "language", .text)
            }
            try db.create(table: "entry_media") { t in
                t.column("id", .text).primaryKey()
                t.column("entry_id", .text).notNull()
                    .references("entries", onDelete: .cascade)
                t.column("media_type", .text).notNull()
                t.column("local_path", .text).notNull()
                t.column("created_at", .datetime).notNull()
            }
            try db.create(index: "idx_entry_media_entry", on: "entry_media", columns: ["entry_id"])
        }

        try migrator.migrate(dbPool)
    }
}
