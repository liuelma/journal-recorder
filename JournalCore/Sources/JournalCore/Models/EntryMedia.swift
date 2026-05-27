import Foundation
import GRDB

public enum MediaType: String, Codable, DatabaseValueConvertible {
    case image, video
}

public struct EntryMedia: Identifiable, Codable, FetchableRecord, MutablePersistableRecord {
    public static let databaseTableName = "entry_media"

    public var id: UUID
    public var entryId: UUID
    public var mediaType: MediaType
    public var localPath: String
    public var createdAt: Date

    public init(id: UUID = UUID(), entryId: UUID, mediaType: MediaType, localPath: String, createdAt: Date = Date()) {
        self.id = id
        self.entryId = entryId
        self.mediaType = mediaType
        self.localPath = localPath
        self.createdAt = createdAt
    }

    public enum CodingKeys: String, CodingKey {
        case id
        case entryId = "entry_id"
        case mediaType = "media_type"
        case localPath = "local_path"
        case createdAt = "created_at"
    }
}
