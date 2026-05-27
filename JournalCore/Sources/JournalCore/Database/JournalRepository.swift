import Foundation
import GRDB

public final class JournalRepository {
    public static let shared = JournalRepository()

    private let db: AppDatabase

    public init(db: AppDatabase = .shared) {
        self.db = db
    }

    // MARK: - Save

    public func saveEntry(_ entry: JournalEntry, bullets: [Bullet], tagNames: [String]) async throws {
        try await db.pool.write { dbConn in
            var mutableEntry = entry
            try mutableEntry.save(dbConn)

            // Save bullets
            for var bullet in bullets {
                try bullet.save(dbConn)
            }

            // Upsert tags and link them
            for name in tagNames {
                let normalised = name.lowercased().trimmingCharacters(in: .whitespaces)
                guard !normalised.isEmpty else { continue }

                // Insert tag if not exists, fetch back id
                try dbConn.execute(
                    sql: "INSERT OR IGNORE INTO tags (id, name) VALUES (?, ?)",
                    arguments: [UUID().uuidString, normalised]
                )
                if let tagId = try String.fetchOne(
                    dbConn,
                    sql: "SELECT id FROM tags WHERE name = ? COLLATE NOCASE",
                    arguments: [normalised]
                ) {
                    try dbConn.execute(
                        sql: "INSERT OR IGNORE INTO entry_tags (entry_id, tag_id) VALUES (?, ?)",
                        arguments: [entry.id.uuidString, tagId]
                    )
                }
            }

            // Seed FTS row
            try dbConn.execute(
                sql: """
                    INSERT INTO entries_fts (entry_id, title, raw_transcript, bullets_text, tags_text)
                    VALUES (?, ?, ?, ?, ?)
                """,
                arguments: [
                    entry.id.uuidString,
                    entry.title,
                    entry.rawTranscript,
                    bullets.map(\.content).joined(separator: " "),
                    tagNames.joined(separator: " ")
                ]
            )
        }
    }

    // MARK: - Fetch

    public func fetchAllEntries() async throws -> [EntryWithMeta] {
        try await db.pool.read { dbConn in
            let entries = try JournalEntry
                .order(Column("created_at").desc)
                .fetchAll(dbConn)

            return try entries.map { entry in
                let tags = try Tag
                    .joining(required: Tag.hasMany(EntryTag.self, using: ForeignKey(["tag_id"])))
                    .filter(Column("entry_id") == entry.id.uuidString)
                    .fetchAll(dbConn)
                return EntryWithMeta(entry: entry, tags: tags)
            }
        }
    }

    public func fetchEntry(id: UUID) async throws -> FullEntry? {
        try await db.pool.read { dbConn in
            guard let entry = try JournalEntry.fetchOne(dbConn, key: id.uuidString) else {
                return nil
            }
            let bullets = try Bullet
                .filter(Column("entry_id") == id.uuidString)
                .order(Column("position"))
                .fetchAll(dbConn)
            let tags = try fetchTags(for: id, in: dbConn)
            let media = try EntryMedia
                .filter(Column("entry_id") == id.uuidString)
                .order(Column("created_at"))
                .fetchAll(dbConn)
            return FullEntry(entry: entry, bullets: bullets, tags: tags, media: media)
        }
    }

    // MARK: - Media

    public func addMedia(_ media: EntryMedia) async throws {
        try await db.pool.write { dbConn in
            var m = media
            try m.save(dbConn)
        }
    }

    public func deleteMedia(id: UUID) async throws {
        try await db.pool.write { dbConn in
            try EntryMedia.deleteOne(dbConn, key: id.uuidString)
        }
    }

    // MARK: - Update

    public func updateEntry(_ entry: JournalEntry) async throws {
        try await db.pool.write { dbConn in
            var mutableEntry = entry
            mutableEntry.updatedAt = Date()
            try mutableEntry.update(dbConn)

            // Rebuild FTS entry row
            try rebuildFTS(for: entry.id, in: dbConn)
        }
    }

    public func updateBullets(_ bullets: [Bullet], forEntry entryId: UUID) async throws {
        try await db.pool.write { dbConn in
            // Delete existing bullets and replace
            try Bullet
                .filter(Column("entry_id") == entryId.uuidString)
                .deleteAll(dbConn)
            for var bullet in bullets {
                bullet.updatedAt = Date()
                try bullet.save(dbConn)
            }
            try rebuildFTS(for: entryId, in: dbConn)
        }
    }

    public func markProcessingComplete(
        entryId: UUID,
        title: String,
        rawTranscript: String,
        bullets: [Bullet],
        tagNames: [String],
        category: EntryCategory? = nil,
        language: String? = nil
    ) async throws {
        try await db.pool.write { dbConn in
            guard var entry = try JournalEntry.fetchOne(dbConn, key: entryId.uuidString) else { return }
            entry.title = title
            entry.rawTranscript = rawTranscript
            entry.isProcessed = .completed
            entry.processingError = nil
            entry.category = category
            entry.language = language
            entry.updatedAt = Date()
            try entry.update(dbConn)

            for var bullet in bullets {
                try bullet.save(dbConn)
            }

            for name in tagNames {
                let normalised = name.lowercased().trimmingCharacters(in: .whitespaces)
                guard !normalised.isEmpty else { continue }
                try dbConn.execute(
                    sql: "INSERT OR IGNORE INTO tags (id, name) VALUES (?, ?)",
                    arguments: [UUID().uuidString, normalised]
                )
                if let tagId = try String.fetchOne(
                    dbConn,
                    sql: "SELECT id FROM tags WHERE name = ? COLLATE NOCASE",
                    arguments: [normalised]
                ) {
                    try dbConn.execute(
                        sql: "INSERT OR IGNORE INTO entry_tags (entry_id, tag_id) VALUES (?, ?)",
                        arguments: [entryId.uuidString, tagId]
                    )
                }
            }

            try rebuildFTS(for: entryId, in: dbConn)
        }
    }

    public func markProcessingFailed(entryId: UUID, error: String) async throws {
        try await db.pool.write { dbConn in
            guard var entry = try JournalEntry.fetchOne(dbConn, key: entryId.uuidString) else { return }
            entry.isProcessed = .failed
            entry.processingError = error
            entry.updatedAt = Date()
            try entry.update(dbConn)
        }
    }

    // MARK: - Delete

    public func deleteEntry(id: UUID) async throws {
        try await db.pool.write { dbConn in
            try JournalEntry.deleteOne(dbConn, key: id.uuidString)
            try dbConn.execute(
                sql: "DELETE FROM entries_fts WHERE entry_id = ?",
                arguments: [id.uuidString]
            )
        }
    }

    // MARK: - Search

    public func search(query: String) async throws -> [EntryWithMeta] {
        guard !query.trimmingCharacters(in: .whitespaces).isEmpty else {
            return try await fetchAllEntries()
        }
        // Append * for prefix matching
        let ftsQuery = query
            .split(separator: " ")
            .map { "\($0)*" }
            .joined(separator: " ")

        return try await db.pool.read { dbConn in
            let matchedIDs = try String.fetchAll(
                dbConn,
                sql: "SELECT entry_id FROM entries_fts WHERE entries_fts MATCH ?",
                arguments: [ftsQuery]
            )
            guard !matchedIDs.isEmpty else { return [] }

            let entries = try JournalEntry
                .filter(matchedIDs.contains(Column("id")))
                .order(Column("created_at").desc)
                .fetchAll(dbConn)

            return try entries.map { entry in
                let tags = try fetchTags(for: entry.id, in: dbConn)
                return EntryWithMeta(entry: entry, tags: tags)
            }
        }
    }

    // MARK: - Private helpers

    private func fetchTags(for entryId: UUID, in db: Database) throws -> [Tag] {
        try Tag.fetchAll(
            db,
            sql: """
                SELECT t.* FROM tags t
                JOIN entry_tags et ON et.tag_id = t.id
                WHERE et.entry_id = ?
            """,
            arguments: [entryId.uuidString]
        )
    }

    private func rebuildFTS(for entryId: UUID, in dbConn: Database) throws {
        guard let entry = try JournalEntry.fetchOne(dbConn, key: entryId.uuidString) else { return }
        let bullets = try Bullet
            .filter(Column("entry_id") == entryId.uuidString)
            .fetchAll(dbConn)
        let tags = try fetchTags(for: entryId, in: dbConn)

        try dbConn.execute(
            sql: "DELETE FROM entries_fts WHERE entry_id = ?",
            arguments: [entryId.uuidString]
        )
        try dbConn.execute(
            sql: """
                INSERT INTO entries_fts (entry_id, title, raw_transcript, bullets_text, tags_text)
                VALUES (?, ?, ?, ?, ?)
            """,
            arguments: [
                entryId.uuidString,
                entry.title,
                entry.rawTranscript,
                bullets.map(\.content).joined(separator: " "),
                tags.map(\.name).joined(separator: " ")
            ]
        )
    }
}
