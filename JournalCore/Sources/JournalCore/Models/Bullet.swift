import Foundation
import GRDB

public struct Bullet: Identifiable, Codable, FetchableRecord, MutablePersistableRecord {
    public static let databaseTableName = "bullets"

    public var id: UUID
    public var entryId: UUID
    public var content: String
    public var position: Int
    public var isEdited: Bool
    public var createdAt: Date
    public var updatedAt: Date

    public init(
        id: UUID = UUID(),
        entryId: UUID,
        content: String,
        position: Int,
        isEdited: Bool = false,
        createdAt: Date = Date(),
        updatedAt: Date = Date()
    ) {
        self.id = id
        self.entryId = entryId
        self.content = content
        self.position = position
        self.isEdited = isEdited
        self.createdAt = createdAt
        self.updatedAt = updatedAt
    }

    public enum CodingKeys: String, CodingKey {
        case id
        case entryId = "entry_id"
        case content
        case position
        case isEdited = "is_edited"
        case createdAt = "created_at"
        case updatedAt = "updated_at"
    }
}
