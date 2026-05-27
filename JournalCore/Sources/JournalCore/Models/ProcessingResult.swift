import Foundation

public struct ProcessingResult: Decodable {
    public let title: String
    public let bullets: [String]
    public let keywords: [String]
    public let category: EntryCategory?
    public let language: String?
}

public struct FullEntry {
    public var entry: JournalEntry
    public var bullets: [Bullet]
    public var tags: [Tag]
    public var media: [EntryMedia]

    public init(entry: JournalEntry, bullets: [Bullet], tags: [Tag], media: [EntryMedia] = []) {
        self.entry = entry
        self.bullets = bullets
        self.tags = tags
        self.media = media
    }
}

public struct EntryWithMeta: Identifiable {
    public var id: UUID { entry.id }
    public var entry: JournalEntry
    public var tags: [Tag]

    public init(entry: JournalEntry, tags: [Tag]) {
        self.entry = entry
        self.tags = tags
    }
}

public struct SearchResult: Identifiable {
    public var id: UUID { entry.id }
    public var entry: JournalEntry
    public var tags: [Tag]
    public var snippet: String

    public init(entry: JournalEntry, tags: [Tag], snippet: String) {
        self.entry = entry
        self.tags = tags
        self.snippet = snippet
    }
}
