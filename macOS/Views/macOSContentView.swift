import SwiftUI
import JournalCore

struct macOSContentView: View {
    @EnvironmentObject var journalVM: JournalViewModel
    @EnvironmentObject var recordingVM: RecordingViewModel
    @State private var selectedEntryId: UUID?
    @State private var showSettings = false

    var body: some View {
        NavigationSplitView {
            macOSSidebarView(selectedEntryId: $selectedEntryId)
        } detail: {
            if let id = selectedEntryId {
                EntryDetailView(entryId: id)
                    .id(id)
            } else {
                ContentUnavailableView(
                    "Select an Entry",
                    systemImage: "list.bullet.rectangle",
                    description: Text("Choose an entry from the sidebar or record a new one.")
                )
            }
        }
        .toolbar {
            ToolbarItem(placement: .primaryAction) {
                Button(action: { showSettings = true }) {
                    Image(systemName: "gear")
                }
            }
        }
        .sheet(isPresented: $showSettings) {
            SettingsView()
                .frame(width: 480, height: 400)
        }
    }
}
