import SwiftUI
import JournalCore

struct SummaryListView: View {
    @EnvironmentObject var journalVM: JournalViewModel

    var body: some View {
        NavigationStack {
            Group {
                if journalVM.isLoading && journalVM.entries.isEmpty {
                    ProgressView("Loading…")
                } else if journalVM.entries.isEmpty {
                    ContentUnavailableView(
                        "No Entries Yet",
                        systemImage: "mic.slash",
                        description: Text("Tap Record to capture your first thought.")
                    )
                } else {
                    List {
                        ForEach(journalVM.entries) { item in
                            NavigationLink(destination: EntryDetailView(entryId: item.id)) {
                                EntryRowView(item: item)
                            }
                        }
                        .onDelete { indexSet in
                            for index in indexSet {
                                let id = journalVM.entries[index].id
                                Task { await journalVM.deleteEntry(id: id) }
                            }
                        }
                    }
                    .listStyle(.insetGrouped)
                }
            }
            .navigationTitle("Journal")
            .searchable(text: $journalVM.searchQuery, prompt: "Search entries…")
            .onChange(of: journalVM.searchQuery) { _, query in
                journalVM.onSearchQueryChanged(query)
            }
            .refreshable { await journalVM.loadEntries() }
        }
    }
}
