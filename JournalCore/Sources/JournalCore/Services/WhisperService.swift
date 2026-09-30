import Foundation

public enum WhisperError: Error {
    case missingAPIKey
    case fileTooLarge
    case networkError(Error)
    case httpError(Int, String)
    case decodingError
}

public final class WhisperService {
    public static let shared = WhisperService()
    private init() {}

    private let endpoint = URL(string: "https://api.openai.com/v1/audio/transcriptions")!
    private let maxFileSizeBytes = 25 * 1024 * 1024  // 25 MB

    public func transcribe(audioURL: URL) async throws -> String {
        let apiKey = try loadAPIKey()
        let fileSize = (try? FileManager.default.attributesOfItem(atPath: audioURL.path)[.size] as? Int) ?? 0

        if fileSize > maxFileSizeBytes {
            return try await transcribeInChunks(audioURL: audioURL, apiKey: apiKey)
        }
        return try await transcribeSingle(audioURL: audioURL, apiKey: apiKey)
    }

    // MARK: - Single file

    private func transcribeSingle(audioURL: URL, apiKey: String) async throws -> String {
        let boundary = UUID().uuidString
        var request = URLRequest(url: endpoint)
        request.httpMethod = "POST"
        request.setValue("Bearer \(apiKey)", forHTTPHeaderField: "Authorization")
        request.setValue("multipart/form-data; boundary=\(boundary)", forHTTPHeaderField: "Content-Type")

        let audioData = try Data(contentsOf: audioURL)
        request.httpBody = buildMultipartBody(
            boundary: boundary,
            audioData: audioData,
            filename: audioURL.lastPathComponent
        )

        return try await performRequest(request)
    }

    // MARK: - Chunked transcription for long recordings

    private func transcribeInChunks(audioURL: URL, apiKey: String) async throws -> String {
        let asset = AVURLAsset(url: audioURL)
        let duration = try await asset.load(.duration)
        let totalSeconds = CMTimeGetSeconds(duration)
        let chunkSeconds: Double = 9 * 60  // 9 minutes per chunk

        var transcripts: [String] = []
        var start: Double = 0

        while start < totalSeconds {
            let end = min(start + chunkSeconds, totalSeconds)
            let chunkURL = FileManager.default.temporaryDirectory
                .appendingPathComponent(UUID().uuidString)
                .appendingPathExtension("m4a")

            let exportSession = AVAssetExportSession(asset: asset, presetName: AVAssetExportPresetAppleM4A)!
            exportSession.outputURL = chunkURL
            exportSession.outputFileType = .m4a
            exportSession.timeRange = CMTimeRange(
                start: CMTime(seconds: start, preferredTimescale: 600),
                end: CMTime(seconds: end, preferredTimescale: 600)
            )
            await exportSession.export()

            let transcript = try await transcribeSingle(audioURL: chunkURL, apiKey: apiKey)
            transcripts.append(transcript)
            try? FileManager.default.removeItem(at: chunkURL)
            start = end
        }
        return transcripts.joined(separator: " ")
    }

    // MARK: - HTTP

    private func performRequest(_ request: URLRequest) async throws -> String {
        let (data, response) = try await URLSession.shared.data(for: request)
        guard let http = response as? HTTPURLResponse else { throw WhisperError.decodingError }

        if http.statusCode != 200 {
            let body = String(data: data, encoding: .utf8) ?? ""
            throw WhisperError.httpError(http.statusCode, body)
        }

        struct Response: Decodable { let text: String }
        guard let decoded = try? JSONDecoder().decode(Response.self, from: data) else {
            throw WhisperError.decodingError
        }
        return decoded.text
    }

    private func buildMultipartBody(boundary: String, audioData: Data, filename: String) -> Data {
        var body = Data()
        let crlf = "\r\n"

        func append(_ string: String) {
            body.append(Data(string.utf8))
        }

        // model field
        append("--\(boundary)\(crlf)")
        append("Content-Disposition: form-data; name=\"model\"\(crlf)\(crlf)")
        append("\(AIModels.transcribe)\(crlf)")

        // response_format field
        append("--\(boundary)\(crlf)")
        append("Content-Disposition: form-data; name=\"response_format\"\(crlf)\(crlf)")
        append("json\(crlf)")

        // file field
        append("--\(boundary)\(crlf)")
        append("Content-Disposition: form-data; name=\"file\"; filename=\"\(filename)\"\(crlf)")
        append("Content-Type: audio/m4a\(crlf)\(crlf)")
        body.append(audioData)
        append(crlf)

        append("--\(boundary)--\(crlf)")
        return body
    }

    private func loadAPIKey() throws -> String {
        do {
            return try KeychainService.shared.load(key: .openAI)
        } catch {
            throw WhisperError.missingAPIKey
        }
    }
}

// AVFoundation imports needed for chunking
import AVFoundation
import CoreMedia
