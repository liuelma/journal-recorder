import SwiftUI
import JournalCore

@main
struct JournalRecorderMacApp: App {
    @StateObject private var journalVM = JournalViewModel()
    @StateObject private var recordingVM = RecordingViewModel()

    var body: some Scene {
        WindowGroup {
            macOSContentView()
                .environmentObject(journalVM)
                .environmentObject(recordingVM)
                .task { await journalVM.loadEntries() }
                .frame(minWidth: 900, minHeight: 600)
        }
        .windowStyle(.titleBar)
        .windowToolbarStyle(.unified)

        // Quick-record from menu bar
        MenuBarExtra("Journal Recorder", systemImage: "mic.circle") {
            RecordingPanelView()
                .environmentObject(recordingVM)
                .environmentObject(journalVM)
                .frame(width: 280)
        }
        .menuBarExtraStyle(.window)
    }
}
