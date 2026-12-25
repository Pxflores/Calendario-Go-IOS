import CoreGraphics
import CryptoKit
import Foundation
import ImageIO

/// Caché en disco de las imágenes, reducidas al leerlas para respetar la memoria de los widgets.
public struct ImageStore: Sendable {
    let directory: URL

    public init(directory: URL = URL.cachesDirectory.appending(path: "imagenes")) {
        self.directory = directory
    }

    public func image(for url: URL, maxPixel: Int) async -> CGImage? {
        let name = SHA256.hash(data: Data(url.absoluteString.utf8))
            .map { String(format: "%02x", $0) }.joined()
        let file = directory.appending(path: name)
        if let data = try? Data(contentsOf: file), let image = Self.decode(data, maxPixel) {
            return image
        }
        guard let (data, response) = try? await URLSession.shared.data(from: url),
            (response as? HTTPURLResponse)?.statusCode == 200,
            data.count <= 3_000_000,
            let image = Self.decode(data, maxPixel)
        else { return nil }
        try? FileManager.default.createDirectory(at: directory, withIntermediateDirectories: true)
        try? data.write(to: file, options: .atomic)
        return image
    }

    static func decode(_ data: Data, _ maxPixel: Int) -> CGImage? {
        guard let source = CGImageSourceCreateWithData(data as CFData, nil) else { return nil }
        let options: [CFString: Any] = [
            kCGImageSourceCreateThumbnailFromImageAlways: true,
            kCGImageSourceCreateThumbnailWithTransform: true,
            kCGImageSourceThumbnailMaxPixelSize: maxPixel,
        ]
        return CGImageSourceCreateThumbnailAtIndex(source, 0, options as CFDictionary)
    }
}
