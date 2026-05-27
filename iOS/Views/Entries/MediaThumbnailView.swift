import SwiftUI
import JournalCore

struct MediaThumbnailView: View {
    let media: EntryMedia
    let onDelete: () -> Void
    @State private var image: UIImage? = nil

    var body: some View {
        ZStack(alignment: .topTrailing) {
            Group {
                if let img = image {
                    Image(uiImage: img)
                        .resizable()
                        .scaledToFill()
                } else {
                    Rectangle()
                        .fill(Color(.systemGray5))
                        .overlay {
                            Image(systemName: media.mediaType == .video ? "play.rectangle.fill" : "photo")
                                .foregroundStyle(.secondary)
                        }
                }
            }
            .frame(width: 90, height: 90)
            .clipShape(RoundedRectangle(cornerRadius: 8))

            if media.mediaType == .video {
                Image(systemName: "play.fill")
                    .font(.caption2)
                    .padding(4)
                    .background(.black.opacity(0.5))
                    .foregroundStyle(.white)
                    .clipShape(Circle())
                    .padding(4)
                    .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .bottomLeading)
            }

            Button(action: onDelete) {
                Image(systemName: "xmark.circle.fill")
                    .foregroundStyle(.white)
                    .background(Color.black.opacity(0.5), in: Circle())
                    .font(.title3)
            }
            .padding(4)
        }
        .frame(width: 90, height: 90)
        .task { await loadThumbnail() }
    }

    private func loadThumbnail() async {
        let url = URL(fileURLWithPath: media.localPath)
        if media.mediaType == .image {
            if let data = try? Data(contentsOf: url) {
                image = UIImage(data: data)
            }
        } else {
            let avAsset = AVURLAsset(url: url)
            let generator = AVAssetImageGenerator(asset: avAsset)
            generator.appliesPreferredTrackTransform = true
            if let cgImage = try? await generator.image(at: .zero).image {
                image = UIImage(cgImage: cgImage)
            }
        }
    }
}

import AVFoundation
