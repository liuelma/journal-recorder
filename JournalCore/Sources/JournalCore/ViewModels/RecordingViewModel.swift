import Foundation
import SwiftUI

@MainActor
public final class RecordingViewModel: ObservableObject {
    @Published public var pipelineStage: PipelineStage = .idle
    @Published public var errorMessage: String?
    @Published public var lastCreatedEntryId: UUID?

    private let audioService: AudioService
    private let pipeline: EntryProcessingPipeline

    public init(
        audioService: AudioService = .shared,
        pipeline: EntryProcessingPipeline = .shared
    ) {
        self.audioService = audioService
        self.pipeline = pipeline
    }

    // Forwarded from AudioService for UI binding
    public var recordingState: RecordingState { audioService.recordingState }
    public var meterLevel: Float { audioService.meterLevel }
    public var recordingDuration: TimeInterval { audioService.recordingDuration }

    public var isRecording: Bool { audioService.recordingState == .recording }
    public var isProcessing: Bool { pipelineStage != .idle && pipelineStage != .done }

    public func toggleRecording() {
        if isRecording {
            Task { await stopAndProcess() }
        } else {
            Task { await startRecording() }
        }
    }

    private func startRecording() async {
        errorMessage = nil
        pipelineStage = .idle
        do {
            try await audioService.startRecording()
        } catch {
            errorMessage = error.localizedDescription
        }
    }

    private func stopAndProcess() async {
        do {
            let audioURL = try await audioService.stopRecording()
            let duration = audioService.recordingDuration

            let entryId = try await pipeline.process(
                audioURL: audioURL,
                duration: duration,
                onStageChange: { [weak self] stage in
                    Task { @MainActor [weak self] in
                        self?.pipelineStage = stage
                    }
                }
            )
            lastCreatedEntryId = entryId

        } catch {
            errorMessage = error.localizedDescription
            pipelineStage = .idle
        }
    }

    public func resetAfterCompletion() {
        pipelineStage = .idle
        lastCreatedEntryId = nil
        errorMessage = nil
    }
}
