import Foundation

public enum PipelineStage: Equatable {
    case idle
    case transcribing
    case generating
    case saving
    case done
    case failed(String)
}

public actor EntryProcessingPipeline {
    public static let shared = EntryProcessingPipeline()

    private let repository: JournalRepository
    private let whisper: WhisperService
    private let claude: ClaudeService
    private let audio: AudioService

    public init(
        repository: JournalRepository = .shared,
        whisper: WhisperService = .shared,
        claude: ClaudeService = .shared,
        audio: AudioService = .shared
    ) {
        self.repository = repository
        self.whisper = whisper
        self.claude = claude
        self.audio = audio
    }

    /// Full pipeline: audio file → saved, processed JournalEntry
    /// Returns the entry ID so the caller can navigate to it.
    public func process(
        audioURL: URL,
        duration: TimeInterval,
        onStageChange: @escaping (PipelineStage) -> Void
    ) async throws -> UUID {
        let entryId = UUID()
        let now = Date()

        // 1. Persist a pending entry immediately so the list updates
        var pendingEntry = JournalEntry(
            id: entryId,
            title: "Processing…",
            rawTranscript: "",
            audioFilePath: nil,
            audioDuration: duration,
            createdAt: now,
            updatedAt: now,
            isProcessed: .pending
        )
        try await repository.saveEntry(pendingEntry, bullets: [], tagNames: [])

        do {
            // 2. Move audio to permanent storage
            let permanentPath = try await MainActor.run {
                try audio.moveToPermStorage(from: audioURL, entryId: entryId)
            }
            pendingEntry.audioFilePath = permanentPath
            try await repository.updateEntry(pendingEntry)

            // 3. Transcribe
            onStageChange(.transcribing)
            let transcript = try await whisper.transcribe(audioURL: URL(fileURLWithPath: permanentPath))

            // 4. Generate bullets, title, keywords via Claude
            onStageChange(.generating)
            let result = try await claude.process(transcript: transcript)

            // 5. Build bullet models
            onStageChange(.saving)
            let bullets = result.bullets.enumerated().map { idx, content in
                Bullet(entryId: entryId, content: content, position: idx)
            }

            // 6. Persist completed entry
            try await repository.markProcessingComplete(
                entryId: entryId,
                title: result.title,
                rawTranscript: transcript,
                bullets: bullets,
                tagNames: result.keywords,
                category: result.category,
                language: result.language
            )

            onStageChange(.done)
            return entryId

        } catch {
            let message = error.localizedDescription
            try await repository.markProcessingFailed(entryId: entryId, error: message)
            onStageChange(.failed(message))
            throw error
        }
    }

    /// Retry a failed entry — re-runs transcription + generation from the saved audio file.
    public func retry(entryId: UUID, onStageChange: @escaping (PipelineStage) -> Void) async throws {
        guard let fullEntry = try await repository.fetchEntry(id: entryId),
              fullEntry.entry.isProcessed == .failed,
              let audioPath = fullEntry.entry.audioFilePath else { return }

        let audioURL = URL(fileURLWithPath: audioPath)

        onStageChange(.transcribing)
        let transcript = try await whisper.transcribe(audioURL: audioURL)

        onStageChange(.generating)
        let result = try await claude.process(transcript: transcript)

        onStageChange(.saving)
        let bullets = result.bullets.enumerated().map { idx, content in
            Bullet(entryId: entryId, content: content, position: idx)
        }

        try await repository.markProcessingComplete(
            entryId: entryId,
            title: result.title,
            rawTranscript: transcript,
            bullets: bullets,
            tagNames: result.keywords,
            category: result.category,
            language: result.language
        )
        onStageChange(.done)
    }
}
