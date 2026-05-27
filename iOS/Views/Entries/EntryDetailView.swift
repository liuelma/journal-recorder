import SwiftUI
import PhotosUI
import JournalCore

struct EntryDetailView: View {
    let entryId: UUID
    @EnvironmentObject var journalVM: JournalViewModel
    @State private var editingTitle = false
    @State private var titleDraft = ""
    @State private var isPlayingAudio = false
    @State private var selectedPhotoItems: [PhotosPickerItem] = []
    @State private var isUploadingMedia = false

    var body: some View {
        Group {
            if let full = journalVM.selectedEntry {
                ScrollView {
                    VStack(alignment: .leading, spacing: 20) {

                        // Title
                        titleSection(full)

                        // Date + duration
                        metaRow(full)

                        Divider()

                        // Tags
                        if !full.tags.isEmpty {
                            TagsHStack(tags: full.tags)
                        }

                        // Category + language
                        if full.entry.category != nil || full.entry.language != nil {
                            metaBadges(full)
                        }

                        // Audio playback
                        if full.entry.audioFilePath != nil {
                            audioSection(full)
                        }

                        // Failed state
                        if full.entry.isProcessed == .failed {
                            failedSection(full)
                        }

                        Divider()

                        // Bullets
                        bulletsSection(full)

                        Divider()

                        // Photos & Videos
                        mediaSection(full)
                    }
                    .padding()
                }
                .navigationTitle("")
                .navigationBarTitleDisplayMode(.inline)
                .toolbar {
                    ToolbarItem(placement: .primaryAction) {
                        if journalVM.isEditingBullets {
                            Button("Save") {
                                Task { await journalVM.saveEdits() }
                            }
                            .disabled(journalVM.isSavingEdits)
                        } else {
                            Button("Edit") { journalVM.startEditing() }
                        }
                    }
                    if journalVM.isEditingBullets {
                        ToolbarItem(placement: .cancellationAction) {
                            Button("Cancel") { journalVM.cancelEditing() }
                        }
                    }
                }
            } else {
                ProgressView("Loading…")
            }
        }
        .task { await journalVM.loadEntry(id: entryId) }
    }

    // MARK: - Subviews

    @ViewBuilder
    private func titleSection(_ full: FullEntry) -> some View {
        if editingTitle {
            HStack {
                TextField("Title", text: $titleDraft)
                    .font(.title2.bold())
                Button("Done") {
                    editingTitle = false
                    Task { await journalVM.updateEntryTitle(titleDraft) }
                }
                .buttonStyle(.borderedProminent)
                .controlSize(.small)
            }
        } else {
            Text(full.entry.title.isEmpty ? "Untitled" : full.entry.title)
                .font(.title2.bold())
                .onTapGesture {
                    titleDraft = full.entry.title
                    editingTitle = true
                }
        }
    }

    @ViewBuilder
    private func metaBadges(_ full: FullEntry) -> some View {
        HStack(spacing: 8) {
            if let cat = full.entry.category {
                CategoryBadge(category: cat)
            }
            if let lang = full.entry.language, lang != "English" {
                Text(lang)
                    .font(.caption2)
                    .padding(.horizontal, 8)
                    .padding(.vertical, 3)
                    .background(.quaternary)
                    .clipShape(Capsule())
            }
            Spacer()
        }
    }

    @ViewBuilder
    private func metaRow(_ full: FullEntry) -> some View {
        HStack(spacing: 12) {
            Label(
                full.entry.createdAt.formatted(date: .long, time: .shortened),
                systemImage: "calendar"
            )
            .font(.caption)
            .foregroundStyle(.secondary)

            if let duration = full.entry.audioDuration {
                Label(formattedDuration(duration), systemImage: "waveform")
                    .font(.caption)
                    .foregroundStyle(.secondary)
            }
        }
    }

    @ViewBuilder
    private func audioSection(_ full: FullEntry) -> some View {
        HStack {
            Button(action: togglePlayback) {
                Label(
                    isPlayingAudio ? "Pause" : "Play Recording",
                    systemImage: isPlayingAudio ? "pause.circle.fill" : "play.circle.fill"
                )
                .font(.subheadline)
            }
            .buttonStyle(.bordered)
        }
    }

    @ViewBuilder
    private func failedSection(_ full: FullEntry) -> some View {
        VStack(alignment: .leading, spacing: 8) {
            Label("Processing failed", systemImage: "exclamationmark.triangle.fill")
                .foregroundStyle(.orange)
                .font(.subheadline.bold())
            if let err = full.entry.processingError {
                Text(err)
                    .font(.caption)
                    .foregroundStyle(.secondary)
            }
            Button("Retry") {
                Task { await journalVM.retryProcessing(entryId: entryId) }
            }
            .buttonStyle(.borderedProminent)
            .controlSize(.small)
        }
        .padding()
        .background(Color.orange.opacity(0.1), in: RoundedRectangle(cornerRadius: 10))
    }

    @ViewBuilder
    private func bulletsSection(_ full: FullEntry) -> some View {
        VStack(alignment: .leading, spacing: 6) {
            Text("Summary")
                .font(.headline)

            if journalVM.isEditingBullets {
                BulletEditorView(bullets: $journalVM.editedBullets)
            } else {
                ForEach(full.bullets) { bullet in
                    HStack(alignment: .top, spacing: 10) {
                        Image(systemName: "circle.fill")
                            .font(.system(size: 6))
                            .foregroundStyle(.secondary)
                            .padding(.top, 7)
                        Text(bullet.content)
                            .font(.body)
                        if bullet.isEdited {
                            Image(systemName: "pencil")
                                .font(.caption2)
                                .foregroundStyle(.tertiary)
                        }
                    }
                }
            }
        }
    }

    @ViewBuilder
    private func mediaSection(_ full: FullEntry) -> some View {
        VStack(alignment: .leading, spacing: 10) {
            HStack {
                Text("Photos & Videos")
                    .font(.headline)
                Spacer()
                PhotosPicker(
                    selection: $selectedPhotoItems,
                    maxSelectionCount: 10,
                    matching: .any(of: [.images, .videos])
                ) {
                    Label("Add", systemImage: "plus")
                        .font(.subheadline)
                }
                .onChange(of: selectedPhotoItems) { _, items in
                    guard !items.isEmpty else { return }
                    Task { await savePickedMedia(items, entryId: full.entry.id) }
                }
            }

            if full.media.isEmpty {
                Text("Add photos or videos to capture the vibe")
                    .font(.caption)
                    .foregroundStyle(.secondary)
                    .frame(maxWidth: .infinity, minHeight: 60)
                    .background(.quaternary.opacity(0.5), in: RoundedRectangle(cornerRadius: 10))
            } else {
                LazyVGrid(columns: [GridItem(.adaptive(minimum: 90))], spacing: 6) {
                    ForEach(full.media) { item in
                        MediaThumbnailView(media: item) {
                            Task { await journalVM.deleteMedia(id: item.id, entryId: full.entry.id) }
                        }
                    }
                }
            }

            if isUploadingMedia {
                HStack {
                    ProgressView()
                    Text("Saving…").font(.caption).foregroundStyle(.secondary)
                }
            }
        }
    }

    // MARK: - Actions

    private func savePickedMedia(_ items: [PhotosPickerItem], entryId: UUID) async {
        isUploadingMedia = true
        defer { isUploadingMedia = false; selectedPhotoItems = [] }
        for item in items {
            guard let data = try? await item.loadTransferable(type: Data.self) else { continue }
            let isVideo = item.supportedContentTypes.contains(where: { $0.conforms(to: .audiovisualContent) })
            let ext = isVideo ? "mov" : "jpg"
            let dir = FileManager.default.urls(for: .documentDirectory, in: .userDomainMask)[0]
                .appendingPathComponent("media", isDirectory: true)
            try? FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
            let fileURL = dir.appendingPathComponent("\(UUID().uuidString).\(ext)")
            try? data.write(to: fileURL)
            let media = EntryMedia(entryId: entryId, mediaType: isVideo ? .video : .image, localPath: fileURL.path)
            try? await JournalRepository.shared.addMedia(media)
        }
        await journalVM.loadEntry(id: entryId)
    }

    private func togglePlayback() {
        guard let path = journalVM.selectedEntry?.entry.audioFilePath else { return }
        if isPlayingAudio {
            AudioService.shared.stopPlayback()
        } else {
            try? AudioService.shared.startPlayback(url: URL(fileURLWithPath: path))
        }
        isPlayingAudio.toggle()
    }

    private func formattedDuration(_ secs: Double) -> String {
        let s = Int(secs)
        return String(format: "%d:%02d", s / 60, s % 60)
    }
}
