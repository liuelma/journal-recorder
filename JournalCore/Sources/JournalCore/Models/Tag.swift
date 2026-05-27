import Foundation
import GRDB

public struct Tag: Identifiable, Codable, FetchableRecord, MutablePersistableRecord {
    public static let databaseTableName = "tags"

    public var id: UUID
    public var name: String

    public init(id: UUID = UUID(), name: String) {
        self.id = id
        self.name = name.lowercased()
    }
}

public struct EntryTag: Codable, FetchableRecord, PersistableRecord {
    public static let databaseTableName = "entry_tags"

    public var entryId: UUID
    public var tagId: UUID

    public init(entryId: UUID, tagId: UUID) {
        self.entryId = entryId
        self.tagId = tagId
    }

    public enum CodingKeys: String, CodingKey {
        case entryId = "entry_id"
        case tagId = "tag_id"
    }
}
