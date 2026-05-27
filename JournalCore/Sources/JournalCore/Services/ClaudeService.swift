import Foundation

public enum ClaudeError: Error {
    case missingAPIKey
    case networkError(Error)
    case httpError(Int, String)
    case invalidResponse
    case jsonParsingFailed(String)
}

public final class ClaudeService {
    public static let shared = ClaudeService()
    private init() {}

    private let endpoint = URL(string: "https://api.anthropic.com/v1/messages")!
    private let model = "claude-sonnet-4-6"

    private let systemPrompt = """
    You are a personal journal assistant. Given a raw audio transcript of someone's spoken thoughts, \
    produce structured output in valid JSON only — no prose, no markdown fences, no extra keys.

    Rules for bullet points:
    - Identify SEMANTIC THEMES and KEY IDEAS, not verbal pauses or filler words
    - Each bullet captures a complete, standalone thought
    - Aim for 3–8 bullets depending on content density
    - Write in first-person to match the speaker's voice
    - Preserve emotional nuance and personal context
    - Do NOT split on pauses — split on meaningful topic shifts

    Rules for keywords:
    - Extract 3–7 specific, meaningful keywords or short phrases
    - Include people, places, emotions, topics, projects mentioned
    - Use lowercase, no punctuation

    Rules for title:
    - A short, evocative phrase (5–8 words) capturing the essence of the entry
    - Not a list of topics — a descriptive, human phrase

    Rules for category — pick exactly ONE:
    - "feelings": emotional processing, mood, mental health, personal struggles or joys
    - "tasks": to-do items, action plans, goals, decisions to make
    - "documentation": factual notes, information capture, meeting notes, instructions
    - "reflection": thinking through a problem, lessons learned, analysis, opinions
    - "memory": capturing an experience, event, or story
    - "ideas": creative thoughts, brainstorming, new concepts, inspiration

    Rules for language:
    - Detect the primary language of the transcript
    - Return the full English name (e.g. "English", "Mandarin Chinese", "Spanish")

    Output format (strict JSON, nothing else):
    {
      "title": "...",
      "bullets": ["...", "..."],
      "keywords": ["...", "..."],
      "category": "...",
      "language": "..."
    }
    """

    public func process(transcript: String) async throws -> ProcessingResult {
        let apiKey = try loadAPIKey()

        let body: [String: Any] = [
            "model": model,
            "max_tokens": 1024,
            "system": systemPrompt,
            "messages": [
                ["role": "user", "content": transcript]
            ]
        ]

        var request = URLRequest(url: endpoint)
        request.httpMethod = "POST"
        request.setValue(apiKey, forHTTPHeaderField: "x-api-key")
        request.setValue("2023-06-01", forHTTPHeaderField: "anthropic-version")
        request.setValue("application/json", forHTTPHeaderField: "Content-Type")
        request.httpBody = try JSONSerialization.data(withJSONObject: body)

        let data = try await performRequest(request)
        return try parseProcessingResult(from: data)
    }

    // MARK: - Private

    private func performRequest(_ request: URLRequest, retries: Int = 3) async throws -> Data {
        var lastError: Error = ClaudeError.networkError(URLError(.unknown))

        for attempt in 0..<retries {
            do {
                let (data, response) = try await URLSession.shared.data(for: request)
                guard let http = response as? HTTPURLResponse else {
                    throw ClaudeError.invalidResponse
                }
                if http.statusCode == 200 { return data }
                // Retry on 529 (overloaded) with backoff
                if http.statusCode == 529 && attempt < retries - 1 {
                    try await Task.sleep(nanoseconds: UInt64(pow(2.0, Double(attempt))) * 1_000_000_000)
                    continue
                }
                let body = String(data: data, encoding: .utf8) ?? ""
                throw ClaudeError.httpError(http.statusCode, body)
            } catch let error as ClaudeError {
                throw error
            } catch {
                lastError = ClaudeError.networkError(error)
                if attempt < retries - 1 {
                    try await Task.sleep(nanoseconds: UInt64(pow(2.0, Double(attempt))) * 500_000_000)
                }
            }
        }
        throw lastError
    }

    private func parseProcessingResult(from data: Data) throws -> ProcessingResult {
        // Claude response: { "content": [{ "type": "text", "text": "{...}" }] }
        struct APIResponse: Decodable {
            struct Content: Decodable { let type: String; let text: String }
            let content: [Content]
        }

        let apiResponse = try JSONDecoder().decode(APIResponse.self, from: data)
        guard let textContent = apiResponse.content.first(where: { $0.type == "text" }) else {
            throw ClaudeError.invalidResponse
        }

        guard let jsonData = textContent.text.data(using: .utf8) else {
            throw ClaudeError.jsonParsingFailed(textContent.text)
        }

        do {
            return try JSONDecoder().decode(ProcessingResult.self, from: jsonData)
        } catch {
            throw ClaudeError.jsonParsingFailed(textContent.text)
        }
    }

    private func loadAPIKey() throws -> String {
        do {
            return try KeychainService.shared.load(key: .anthropic)
        } catch {
            throw ClaudeError.missingAPIKey
        }
    }
}
