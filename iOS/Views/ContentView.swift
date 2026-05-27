import SwiftUI
import JournalCore

struct ContentView: View {
    @EnvironmentObject var journalVM: JournalViewModel
    @EnvironmentObject var recordingVM: RecordingViewModel

    var body: some View {
        TabView {
            RecordingView()
                .tabItem {
                    Label("Record", systemImage: "mic.circle.fill")
                }

            SummaryListView()
                .tabItem {
                    Label("Journal", systemImage: "list.bullet.rectangle")
                }

            SettingsView()
                .tabItem {
                    Label("Settings", systemImage: "gear")
                }
        }
    }
}
