import Foundation

/// Single source of truth for every AI model the native app calls.
/// Keep in sync with web: ~/Apps/journal-recorder/src/lib/models.ts
public enum AIModels {
    /// Entry summaries (title, bullets, keywords)
    public static let summary = "claude-sonnet-4-6"
    /// Speech-to-text (OpenAI). Candidate upgrade for Mandarin: "gpt-4o-transcribe"
    public static let transcribe = "whisper-1"
}
