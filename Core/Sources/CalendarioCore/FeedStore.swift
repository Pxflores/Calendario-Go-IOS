import Foundation

public struct Snapshot: Sendable {
    public let events: [PogoEvent]
    public let updated: Date
    /// La última descarga falló y se muestran datos guardados.
    public let stale: Bool
}

/// Descarga los eventos y guarda la última respuesta válida.
/// La app y cada widget usan su propia copia: una cuenta gratuita de Apple no
/// garantiza un contenedor compartido (App Groups) al instalar desde Windows.
public struct FeedStore: Sendable {
    public typealias Fetch = @Sendable (URL) async throws -> (Data, Int)

    public static let source = URL(
        string: "https://raw.githubusercontent.com/bigfoott/ScrapedDuck/data/events.json")!

    let file: URL
    let fetch: Fetch
    let retryDelays: [Double]

    public init(
        directory: URL = URL.applicationSupportDirectory,
        retryDelays: [Double] = [0.8, 2],
        fetch: @escaping Fetch = FeedStore.download
    ) {
        file = directory.appending(path: "events.json")
        self.retryDelays = retryDelays
        self.fetch = fetch
    }

    public static func download(_ url: URL) async throws -> (Data, Int) {
        var request = URLRequest(url: url)
        request.timeoutInterval = 12
        request.cachePolicy = .reloadIgnoringLocalCacheData
        let (data, response) = try await URLSession.shared.data(for: request)
        return (data, (response as? HTTPURLResponse)?.statusCode ?? 0)
    }

    public func cached() -> Snapshot? { read(stale: false) }

    private func read(stale: Bool) -> Snapshot? {
        guard let data = try? Data(contentsOf: file), let events = try? Feed.parse(data) else {
            return nil
        }
        let attributes = try? FileManager.default.attributesOfItem(
            atPath: file.path(percentEncoded: false))
        let updated = attributes?[.modificationDate] as? Date ?? .distantPast
        return Snapshot(events: events, updated: updated, stale: stale)
    }

    /// Descarga y, si algo falla, devuelve lo guardado. `nil` si no hay nada.
    public func load(maxAge: TimeInterval = 0) async -> Snapshot? {
        if let saved = cached(), Date().timeIntervalSince(saved.updated) < maxAge { return saved }
        do {
            return try await refresh()
        } catch {
            return read(stale: true)
        }
    }

    public func refresh() async throws -> Snapshot {
        let data = try await fetchWithRetries()
        // Solo se sustituye lo guardado si la respuesta contiene eventos válidos.
        let events = try Feed.parse(data)
        try? FileManager.default.createDirectory(
            at: file.deletingLastPathComponent(), withIntermediateDirectories: true)
        try? data.write(to: file, options: .atomic)
        return Snapshot(events: events, updated: Date(), stale: false)
    }

    private func fetchWithRetries() async throws -> Data {
        var attempt = 0
        while true {
            do {
                let (data, status) = try await fetch(Self.source)
                guard status == 200 else { throw FeedError.http(status) }
                guard data.count <= 5_000_000 else { throw FeedError.tooLarge }
                return data
            } catch {
                guard attempt < retryDelays.count, Self.isTransient(error) else { throw error }
                try await Task.sleep(for: .seconds(retryDelays[attempt]))
                attempt += 1
            }
        }
    }

    static func isTransient(_ error: Error) -> Bool {
        if case FeedError.http(let status) = error { return status == 429 || status >= 500 }
        guard let error = error as? URLError else { return false }
        return error.code != .cancelled
    }
}
