import SwiftUI
import JournalCore

struct SettingsView: View {
    @State private var openAIKey = ""
    @State private var anthropicKey = ""
    @State private var showOpenAIKey = false
    @State private var showAnthropicKey = false
    @State private var savedMessage: String?

    var body: some View {
        NavigationStack {
            Form {
                Section {
                    apiKeyField(
                        label: "OpenAI API Key",
                        placeholder: "sk-...",
                        text: $openAIKey,
                        reveal: $showOpenAIKey
                    )
                } header: {
                    Text("Transcription (Whisper)")
                } footer: {
                    Text("Used to transcribe your audio recordings.")
                }

                Section {
                    apiKeyField(
                        label: "Anthropic API Key",
                        placeholder: "sk-ant-...",
                        text: $anthropicKey,
                        reveal: $showAnthropicKey
                    )
                } header: {
                    Text("AI Summarization (Claude)")
                } footer: {
                    Text("Used to generate titles, bullet points, and keywords.")
                }

                Section {
                    Button("Save API Keys") { saveKeys() }
                        .disabled(openAIKey.isEmpty && anthropicKey.isEmpty)
                }

                if let message = savedMessage {
                    Section {
                        Text(message)
                            .foregroundStyle(message.contains("✓") ? .green : .red)
                            .font(.footnote)
                    }
                }

                Section("About") {
                    LabeledContent("Version", value: "1.0.0")
                    Link("Report an issue", destination: URL(string: "https://github.com")!)
                }
            }
            .navigationTitle("Settings")
            .onAppear { loadKeys() }
        }
    }

    @ViewBuilder
    private func apiKeyField(
        label: String,
        placeholder: String,
        text: Binding<String>,
        reveal: Binding<Bool>
    ) -> some View {
        HStack {
            if reveal.wrappedValue {
                TextField(placeholder, text: text)
                    .autocorrectionDisabled()
                    .textInputAutocapitalization(.never)
            } else {
                SecureField(placeholder, text: text)
            }
            Button(action: { reveal.wrappedValue.toggle() }) {
                Image(systemName: reveal.wrappedValue ? "eye.slash" : "eye")
                    .foregroundStyle(.secondary)
            }
            .buttonStyle(.plain)
        }
    }

    private func loadKeys() {
        openAIKey = (try? KeychainService.shared.load(key: .openAI)) ?? ""
        anthropicKey = (try? KeychainService.shared.load(key: .anthropic)) ?? ""
    }

    private func saveKeys() {
        do {
            if !openAIKey.isEmpty { try KeychainService.shared.save(key: .openAI, value: openAIKey) }
            if !anthropicKey.isEmpty { try KeychainService.shared.save(key: .anthropic, value: anthropicKey) }
            savedMessage = "✓ Keys saved securely"
        } catch {
            savedMessage = "Failed: \(error.localizedDescription)"
        }
        DispatchQueue.main.asyncAfter(deadline: .now() + 3) { savedMessage = nil }
    }
}
