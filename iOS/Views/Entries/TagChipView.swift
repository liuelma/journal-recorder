import SwiftUI
import JournalCore

struct TagChipView: View {
    let tag: Tag

    var body: some View {
        Text("#\(tag.name)")
            .font(.caption2)
            .fontWeight(.medium)
            .foregroundStyle(Color.accentColor)
            .padding(.horizontal, 8)
            .padding(.vertical, 4)
            .background(Color.accentColor.opacity(0.12), in: Capsule())
    }
}

struct TagsHStack: View {
    let tags: [Tag]

    var body: some View {
        if !tags.isEmpty {
            ScrollView(.horizontal, showsIndicators: false) {
                HStack(spacing: 6) {
                    ForEach(tags) { tag in
                        TagChipView(tag: tag)
                    }
                }
            }
        }
    }
}
