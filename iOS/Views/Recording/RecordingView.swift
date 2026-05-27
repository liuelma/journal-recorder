import SwiftUI
import JournalCore

struct RecordingView: View {
    @EnvironmentObject var recordingVM: RecordingViewModel
    @EnvironmentObject var journalVM: JournalViewModel

    var body: some View {
        NavigationStack {
            VStack(spacing: 32) {
                Spacer()

                // Waveform
                WaveformView(level: recordingVM.meterLevel, isActive: recordingVM.isRecording)
                    .padding(.horizontal)

                // Duration
                if recordingVM.isRecording {
                    Text(formattedDuration)
                        .font(.system(.title2, design: .monospaced))
                        .foregroundStyle(.secondary)
                        .transition(.opacity)
                }

                // Stage label while processing
                if recordingVM.isProcessing {
                    VStack(spacing: 8) {
                        ProgressView()
                        Text(stageLabel)
                            .font(.subheadline)
                            .foregroundStyle(.secondary)
                    }
                    .transition(.opacity)
                }

                // Error
                if let error = recordingVM.errorMessage {
                    Text(error)
                        .font(.footnote)
                        .foregroundStyle(.red)
                        .multilineTextAlignment(.center)
                        .padding(.horizontal)
                }

                // Record button
                Button(action: { recordingVM.toggleRecording() }) {
                    ZStack {
                        Circle()
                            .fill(recordingVM.isRecording ? Color.red : Color.accentColor)
                            .frame(width: 80, height: 80)
                            .shadow(radius: recordingVM.isRecording ? 8 : 4)
                            .scaleEffect(recordingVM.isRecording ? 1.1 : 1.0)
                            .animation(.easeInOut(duration: 0.6).repeatForever(autoreverses: true),
                                       value: recordingVM.isRecording)

                        Image(systemName: recordingVM.isRecording ? "stop.fill" : "mic.fill")
                            .font(.system(size: 30))
                            .foregroundStyle(.white)
                    }
                }
                .disabled(recordingVM.isProcessing)
                .accessibilityLabel(recordingVM.isRecording ? "Stop recording" : "Start recording")

                Text(recordingVM.isRecording
                     ? "Tap to stop and process"
                     : recordingVM.isProcessing ? "" : "Tap to start recording")
                    .font(.caption)
                    .foregroundStyle(.secondary)

                Spacer()
            }
            .navigationTitle("Record")
            .animation(.easeInOut, value: recordingVM.isRecording)
            .animation(.easeInOut, value: recordingVM.isProcessing)
            .onChange(of: recordingVM.pipelineStage) { _, stage in
                if stage == .done {
                    Task {
                        await journalVM.loadEntries()
                        recordingVM.resetAfterCompletion()
                    }
                }
            }
        }
    }

    private var formattedDuration: String {
        let secs = Int(recordingVM.recordingDuration)
        return String(format: "%02d:%02d", secs / 60, secs % 60)
    }

    private var stageLabel: String {
        switch recordingVM.pipelineStage {
        case .transcribing: return "Transcribing audio…"
        case .generating: return "Generating summary…"
        case .saving: return "Saving entry…"
        default: return "Processing…"
        }
    }
}
