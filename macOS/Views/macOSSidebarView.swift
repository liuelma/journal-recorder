import SwiftUI
import JournalCore

struct macOSSidebarView: View {
    @EnvironmentObject var journalVM: JournalViewModel
    @EnvironmentObject var recordingVM: RecordingViewModel
    @Binding var selectedEntryId: UUID?

    var body: some View {
        VStack(spacing: 0) {
            // Inline recording controls at top of sidebar
            RecordingPanelView()
                .environmentObject(recordingVM)
                .environmentObject(journalVM)
                .padding()
                .background(Color(nsColor: .controlBackgroundColor))

            Divider()

            // Search
            HStack {
                Image(systemName: "magnifyingglass")
                    .foregroundStyle(.secondary)
                TextField("Search…", text: $journalVM.searchQuery)
                    .onChange(of: journalVM.searchQuery) { _, q in
                        journalVM.onSearchQueryChanged(q)
                    }
            }
            .padding(.horizontal)
            .padding(.vertical, 8)

            Divider()

            // Entry list
            List(journalVM.entries, selection: $selectedEntryId) { item in
                EntryRowView(item: item)
                    .tag(item.id)
            }
            .listStyle(.sidebar)
        }
        .navigationSplitViewColumnWidth(min: 260, ideal: 300)
        .navigationTitle("Journal")
    }
}
