import SwiftUI

struct WaveformView: View {
    var level: Float  // 0.0 – 1.0
    var isActive: Bool

    private let barCount = 30
    @State private var bars: [Float] = Array(repeating: 0.1, count: 30)

    var body: some View {
        HStack(alignment: .center, spacing: 3) {
            ForEach(0..<barCount, id: \.self) { i in
                RoundedRectangle(cornerRadius: 2)
                    .fill(isActive ? Color.accentColor : Color.gray.opacity(0.3))
                    .frame(width: 3, height: CGFloat(bars[i]) * 60 + 4)
                    .animation(.easeOut(duration: 0.05), value: bars[i])
            }
        }
        .frame(height: 64)
        .onChange(of: level) { _, newLevel in
            updateBars(level: newLevel)
        }
    }

    private func updateBars(level: Float) {
        bars.removeFirst()
        bars.append(max(0.05, level + Float.random(in: -0.1...0.1)))
    }
}
