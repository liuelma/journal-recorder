import Foundation
import AVFoundation

public enum AudioServiceError: Error {
    case permissionDenied
    case sessionSetupFailed(Error)
    case recordingFailed(Error)
    case noRecordingInProgress
}

public enum RecordingState {
    case idle
    case recording
    case processing
}

@MainActor
public final class AudioService: NSObject, ObservableObject {
    public static let shared = AudioService()

    @Published public var recordingState: RecordingState = .idle
    @Published public var meterLevel: Float = 0
    @Published public var recordingDuration: TimeInterval = 0

    private var recorder: AVAudioRecorder?
    private var player: AVAudioPlayer?
    private var meterTimer: Timer?
    private var durationTimer: Timer?
    private var currentTempURL: URL?

    private override init() {
        super.init()
    }

    // MARK: - Permissions

    public func requestPermission() async -> Bool {
        #if os(iOS)
        return await AVAudioApplication.requestRecordPermission()
        #else
        return await withCheckedContinuation { continuation in
            AVCaptureDevice.requestAccess(for: .audio) { granted in
                continuation.resume(returning: granted)
            }
        }
        #endif
    }

    // MARK: - Recording

    public func startRecording() async throws {
        let granted = await requestPermission()
        guard granted else { throw AudioServiceError.permissionDenied }

        #if os(iOS)
        let session = AVAudioSession.sharedInstance()
        do {
            try session.setCategory(.record, mode: .default)
            try session.setActive(true)
        } catch {
            throw AudioServiceError.sessionSetupFailed(error)
        }
        #endif

        let tempURL = FileManager.default.temporaryDirectory
            .appendingPathComponent(UUID().uuidString)
            .appendingPathExtension("m4a")
        currentTempURL = tempURL

        // 16kHz mono AAC — optimal for Whisper
        let settings: [String: Any] = [
            AVFormatIDKey: Int(kAudioFormatMPEG4AAC),
            AVSampleRateKey: 16000,
            AVNumberOfChannelsKey: 1,
            AVEncoderAudioQualityKey: AVAudioQuality.high.rawValue
        ]

        do {
            recorder = try AVAudioRecorder(url: tempURL, settings: settings)
            recorder?.delegate = self
            recorder?.isMeteringEnabled = true
            recorder?.record()
        } catch {
            throw AudioServiceError.recordingFailed(error)
        }

        recordingState = .recording
        recordingDuration = 0
        startTimers()
    }

    public func stopRecording() async throws -> URL {
        guard let recorder, recorder.isRecording else {
            throw AudioServiceError.noRecordingInProgress
        }
        recorder.stop()
        stopTimers()
        meterLevel = 0
        recordingState = .processing

        #if os(iOS)
        try? AVAudioSession.sharedInstance().setActive(false)
        #endif

        guard let url = currentTempURL else {
            throw AudioServiceError.noRecordingInProgress
        }
        return url
    }

    // MARK: - Playback

    public func startPlayback(url: URL) throws {
        player = try AVAudioPlayer(contentsOf: url)
        player?.play()
    }

    public func stopPlayback() {
        player?.stop()
        player = nil
    }

    // MARK: - Audio file management

    public func moveToPermStorage(from tempURL: URL, entryId: UUID) throws -> String {
        let appSupport = try FileManager.default.url(
            for: .applicationSupportDirectory,
            in: .userDomainMask,
            appropriateFor: nil,
            create: true
        )
        let audioDir = appSupport
            .appendingPathComponent("JournalRecorder/audio", isDirectory: true)
        try FileManager.default.createDirectory(at: audioDir, withIntermediateDirectories: true)

        let destURL = audioDir.appendingPathComponent(entryId.uuidString).appendingPathExtension("m4a")
        if FileManager.default.fileExists(atPath: destURL.path) {
            try FileManager.default.removeItem(at: destURL)
        }
        try FileManager.default.moveItem(at: tempURL, to: destURL)
        return destURL.path
    }

    public func audioURL(for relativePath: String) -> URL {
        URL(fileURLWithPath: relativePath)
    }

    // MARK: - Private

    private func startTimers() {
        meterTimer = Timer.scheduledTimer(withTimeInterval: 1.0 / 30, repeats: true) { [weak self] _ in
            guard let self, let recorder = self.recorder else { return }
            recorder.updateMeters()
            let power = recorder.averagePower(forChannel: 0)
            // Normalise -60…0 dB to 0…1
            let normalised = max(0, (power + 60) / 60)
            Task { @MainActor in self.meterLevel = normalised }
        }
        durationTimer = Timer.scheduledTimer(withTimeInterval: 1, repeats: true) { [weak self] _ in
            guard let self else { return }
            Task { @MainActor in self.recordingDuration += 1 }
        }
    }

    private func stopTimers() {
        meterTimer?.invalidate()
        meterTimer = nil
        durationTimer?.invalidate()
        durationTimer = nil
    }
}

extension AudioService: AVAudioRecorderDelegate {
    public func audioRecorderDidFinishRecording(_ recorder: AVAudioRecorder, successfully flag: Bool) {
        if !flag {
            Task { @MainActor in self.recordingState = .idle }
        }
    }
}
