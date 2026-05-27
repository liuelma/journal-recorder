import SwiftUI
import JournalCore

struct EntryRowView: View {
    let item: EntryWithMeta

    var body: some View {
        VStack(alignment: .leading, spacing: 6) {
            HStack {
                Text(item.entry.title.isEmpty ? "Processing…" : item.entry.title)
                    .font(.headline)
                    .lineLimit(2)
                Spacer()
                if item.entry.isProcessed == .failed {
                    Image(systemName: "exclamationmark.circle.fill")
                        .foregroundStyle(.red)
                }
                if item.entry.isProcessed == .pending {
                    ProgressView()
                        .scaleEffect(0.7)
                }
            }

            HStack(spacing: 6) {
                Text(item.entry.createdAt.formatted(date: .abbreviated, time: .shortened))
                    .font(.caption)
                    .foregroundStyle(.secondary)

                if let lang = item.entry.language, lang != "English" {
                    Text(lang)
                        .font(.caption2)
                        .padding(.horizontal, 6)
                        .padding(.vertical, 2)
                        .background(.quaternary)
                        .clipShape(Capsule())
                }
            }

            if let cat = item.entry.category {
                CategoryBadge(category: cat)
            }

            TagsHStack(tags: item.tags)
        }
        .padding(.vertical, 4)
    }
}

struct CategoryBadge: View {
    let category: EntryCategory

    var body: some View {
        Label(category.label, systemImage: sfSymbol)
            .font(.caption2.weight(.medium))
            .padding(.horizontal, 8)
            .padding(.vertical, 3)
            .background(color.opacity(0.15))
            .foregroundStyle(color)
            .clipShape(Capsule())
    }

    private var color: Color {
        switch category {
        case .feelings:      return .purple
        case .tasks:         return .blue
        case .documentation: return .gray
        case .reflection:    return .orange
        case .memory:        return .green
        case .ideas:         return .yellow
        }
    }

    private var sfSymbol: String {
        switch category {
        case .feelings:      return "heart"
        case .tasks:         return "checkmark.circle"
        case .documentation: return "doc.text"
        case .reflection:    return "magnifyingglass"
        case .memory:        return "sparkles"
        case .ideas:         return "lightbulb"
        }
    }
}
