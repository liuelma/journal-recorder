import Foundation
import GRDB

public enum ProcessingState: Int, Codable, DatabaseValueConvertible {
    case pending = 0
    case completed = 1
    case failed = 2
}

public enum EntryCategory: String, Codable, CaseIterable, DatabaseValueConvertible {
    case feelings, tasks, documentation, reflection, memory, ideas

    public var label: String {
        switch self {
        case .feelings:      return "Feelings"
        case .tasks:         return "Tasks"
        case .documentation: return "Documentation"
        case .reflection:    return "Reflection"
        case .memory:        return "Memory"
        case .ideas:         return "Ideas"
        }
    }

    public var emoji: String {
        switch self {
        case .feelings:      return "💭"
        case .tasks:         return "✅"
        case .documentation: return "📝"
        case .reflection:    return "🔍"
        case .memory:        return "✨"
        case .ideas:         return "💡"
        }
    }
}

public struct JournalEntry: Identifiable, Codable, FetchableRecord, MutablePersistableRecord {
    public static let databaseTableName = "entries"

    public var id: UUID
    public var title: String
    public var rawTranscript: String
    public var audioFilePath: String?
    public var audioDuration: Double?
    public var createdAt: Date
    public var updatedAt: Date
    public var isProcessed: ProcessingState
    public var processingError: String?
    public var category: EntryCategory?
    public var language: String?

    public init(
        id: UUID = UUID(),
        title: String = "",
        rawTranscript: String = "",
        audioFilePath: String? = nil,
        audioDuration: Double? = nil,
        createdAt: Date = Date(),
        updatedAt: Date = Date(),
        isProcessed: ProcessingState = .pending,
        processingError: String? = nil,
        category: EntryCategory? = nil,
        language: String? = nil
    ) {
        self.id = id
        self.title = title
        self.rawTranscript = rawTranscript
        self.audioFilePath = audioFilePath
        self.audioDuration = audioDuration
        self.createdAt = createdAt
        self.updatedAt = updatedAt
        self.isProcessed = isProcessed
        self.processingError = processingError
        self.category = category
        self.language = language
    }

    public enum CodingKeys: String, CodingKey {
        case id
        case title
        case rawTranscript = "raw_transcript"
        case audioFilePath = "audio_file_path"
        case audioDuration = "audio_duration"
        case createdAt = "created_at"
        case updatedAt = "updated_at"
        case isProcessed = "is_processed"
        case processingError = "processing_error"
        case category
        case language
    }
}
