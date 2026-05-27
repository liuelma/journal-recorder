import Foundation
import Combine

@MainActor
public final class JournalViewModel: ObservableObject {
    @Published public var entries: [EntryWithMeta] = []
    @Published public var searchQuery: String = ""
    @Published public var isLoading = false
    @Published public var errorMessage: String?

    // Detail state
    @Published public var selectedEntry: FullEntry?
    @Published public var editedBullets: [Bullet] = []
    @Published public var isEditingBullets = false
    @Published public var isSavingEdits = false

    private let repository: JournalRepository
    private var searchDebounce: Task<Void, Never>?

    public init(repository: JournalRepository = .shared) {
        self.repository = repository
    }

    // MARK: - List

    public func loadEntries() async {
        isLoading = true
        defer { isLoading = false }
        do {
            entries = try await repository.fetchAllEntries()
        } catch {
            errorMessage = error.localizedDescription
        }
    }

    public func onSearchQueryChanged(_ query: String) {
        searchDebounce?.cancel()
        searchDebounce = Task {
            try? await Task.sleep(nanoseconds: 300_000_000)
            guard !Task.isCancelled else { return }
            await performSearch(query: query)
        }
    }

    private func performSearch(query: String) async {
        do {
            entries = try await repository.search(query: query)
        } catch {
            errorMessage = error.localizedDescription
        }
    }

    // MARK: - Detail

    public func loadEntry(id: UUID) async {
        do {
            selectedEntry = try await repository.fetchEntry(id: id)
            if let entry = selectedEntry {
                editedBullets = entry.bullets
            }
        } catch {
            errorMessage = error.localizedDescription
        }
    }

    public func startEditing() {
        isEditingBullets = true
    }

    public func cancelEditing() {
        editedBullets = selectedEntry?.bullets ?? []
        isEditingBullets = false
    }

    public func saveEdits() async {
        guard let entryId = selectedEntry?.entry.id else { return }
        isSavingEdits = true
        defer { isSavingEdits = false }

        let updated = editedBullets.enumerated().map { idx, bullet in
            var b = bullet
            b.position = idx
            b.isEdited = true
            b.updatedAt = Date()
            return b
        }

        do {
            try await repository.updateBullets(updated, forEntry: entryId)
            await loadEntry(id: entryId)
            isEditingBullets = false
        } catch {
            errorMessage = error.localizedDescription
        }
    }

    public func updateEntryTitle(_ title: String) async {
        guard var entry = selectedEntry?.entry else { return }
        entry.title = title
        do {
            try await repository.updateEntry(entry)
            await loadEntry(id: entry.id)
            await loadEntries()
        } catch {
            errorMessage = error.localizedDescription
        }
    }

    public func deleteEntry(id: UUID) async {
        do {
            try await repository.deleteEntry(id: id)
            if selectedEntry?.entry.id == id { selectedEntry = nil }
            await loadEntries()
        } catch {
            errorMessage = error.localizedDescription
        }
    }

    public func retryProcessing(entryId: UUID) async {
        do {
            try await EntryProcessingPipeline.shared.retry(entryId: entryId) { _ in }
            await loadEntries()
            await loadEntry(id: entryId)
        } catch {
            errorMessage = error.localizedDescription
        }
    }

    public func deleteMedia(id: UUID, entryId: UUID) async {
        do {
            try await repository.deleteMedia(id: id)
            await loadEntry(id: entryId)
        } catch {
            errorMessage = error.localizedDescription
        }
    }
}
