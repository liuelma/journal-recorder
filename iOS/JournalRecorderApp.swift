import SwiftUI
import JournalCore

@main
struct JournalRecorderApp: App {
    @StateObject private var journalVM = JournalViewModel()
    @StateObject private var recordingVM = RecordingViewModel()

    var body: some Scene {
        WindowGroup {
            ContentView()
                .environmentObject(journalVM)
                .environmentObject(recordingVM)
                .task { await journalVM.loadEntries() }
        }
    }
}
