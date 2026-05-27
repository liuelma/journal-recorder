import SwiftUI
import JournalCore

/// Compact recording panel — used in the macOS sidebar and menu bar extra.
struct RecordingPanelView: View {
    @EnvironmentObject var recordingVM: RecordingViewModel
    @EnvironmentObject var journalVM: JournalViewModel

    var body: some View {
        VStack(spacing: 12) {
            WaveformView(level: recordingVM.meterLevel, isActive: recordingVM.isRecording)
                .frame(height: 44)

            if recordingVM.isRecording {
                Text(formattedDuration)
                    .font(.system(.body, design: .monospaced))
                    .foregroundStyle(.secondary)
            }

            if recordingVM.isProcessing {
                HStack(spacing: 6) {
                    ProgressView().scaleEffect(0.7)
                    Text(stageLabel).font(.caption).foregroundStyle(.secondary)
                }
            }

            Button(action: { recordingVM.toggleRecording() }) {
                Label(
                    recordingVM.isRecording ? "Stop" : "Record",
                    systemImage: recordingVM.isRecording ? "stop.circle.fill" : "mic.circle.fill"
                )
                .frame(maxWidth: .infinity)
            }
            .buttonStyle(.borderedProminent)
            .tint(recordingVM.isRecording ? .red : .accentColor)
            .disabled(recordingVM.isProcessing)
            .controlSize(.large)

            if let error = recordingVM.errorMessage {
                Text(error)
                    .font(.caption)
                    .foregroundStyle(.red)
                    .multilineTextAlignment(.center)
            }
        }
        .onChange(of: recordingVM.pipelineStage) { _, stage in
            if stage == .done {
                Task {
                    await journalVM.loadEntries()
                    recordingVM.resetAfterCompletion()
                }
            }
        }
    }

    private var formattedDuration: String {
        let s = Int(recordingVM.recordingDuration)
        return String(format: "%02d:%02d", s / 60, s % 60)
    }

    private var stageLabel: String {
        switch recordingVM.pipelineStage {
        case .transcribing: return "Transcribing…"
        case .generating: return "Generating summary…"
        case .saving: return "Saving…"
        default: return "Processing…"
        }
    }
}
