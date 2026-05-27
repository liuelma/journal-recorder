import SwiftUI
import JournalCore

struct BulletEditorView: View {
    @Binding var bullets: [Bullet]

    var body: some View {
        ForEach($bullets) { $bullet in
            HStack(alignment: .top, spacing: 10) {
                Image(systemName: "circle.fill")
                    .font(.system(size: 6))
                    .foregroundStyle(.secondary)
                    .padding(.top, 8)

                TextField("Bullet point", text: $bullet.content, axis: .vertical)
                    .lineLimit(2...6)
            }
        }
        .onMove { from, to in
            bullets.move(fromOffsets: from, toOffset: to)
        }
        .onDelete { indexSet in
            bullets.remove(atOffsets: indexSet)
        }

        Button(action: addBullet) {
            Label("Add point", systemImage: "plus.circle")
                .font(.subheadline)
        }
    }

    private func addBullet() {
        let newBullet = Bullet(entryId: bullets.first?.entryId ?? UUID(), content: "", position: bullets.count)
        bullets.append(newBullet)
    }
}
