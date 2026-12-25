import CalendarioCore
import UIKit
import WidgetKit

enum WidgetContent {
    case current, upcoming, raids, lockScreen
}

struct AgendaEntry: TimelineEntry {
    let date: Date
    var current: [PogoEvent] = []
    var upcoming: [PogoEvent] = []
    var raids: [PogoEvent] = []
    var images: [URL: UIImage] = [:]
    var hasData = true

    /// Lo que está activo o, si no hay nada, lo siguiente.
    var highlighted: PogoEvent? { current.first ?? upcoming.first }
}

extension PogoEvent {
    /// Icono del Pokémon, mejor que el banner en tamaños pequeños.
    var iconURL: URL? { pokemon.first?.image ?? banner }
}

struct AgendaProvider: TimelineProvider {
    let content: WidgetContent

    func placeholder(in context: Context) -> AgendaEntry { AgendaEntry(date: Date()) }

    func getSnapshot(in context: Context, completion: @escaping (AgendaEntry) -> Void) {
        Task {
            let snapshot = await FeedStore().load(maxAge: 6 * 3600)
            completion(await self.entries(snapshot, dates: [Date()])[0])
        }
    }

    func getTimeline(in context: Context, completion: @escaping (Timeline<AgendaEntry>) -> Void) {
        Task {
            let now = Date()
            let snapshot = await FeedStore().load(maxAge: 30 * 60)
            let dates = Agenda(snapshot?.events ?? []).timelineDates(from: now)
            let timeline = await self.entries(snapshot, dates: dates)
            // Con datos frescos basta cada 4 horas; tras un fallo se reintenta antes.
            let fresh = snapshot.map { !$0.stale } ?? false
            let next = now.addingTimeInterval(fresh ? 4 * 3600 : 30 * 60)
            completion(Timeline(entries: timeline, policy: .after(next)))
        }
    }

    private func entries(_ snapshot: Snapshot?, dates: [Date]) async -> [AgendaEntry] {
        let agenda = Agenda(snapshot?.events ?? [])
        var result = dates.map { date in
            AgendaEntry(
                date: date,
                current: Array(agenda.current(at: date).prefix(4)),
                upcoming: Array(agenda.upcoming(after: date).prefix(5)),
                raids: Array(agenda.rotations(at: date).prefix(4)),
                hasData: snapshot != nil)
        }
        var images: [URL: UIImage] = [:]
        let store = ImageStore()
        for url in Set(result.flatMap(imageURLs)) {
            if let image = await store.image(for: url, maxPixel: content == .current ? 480 : 140) {
                images[url] = UIImage(cgImage: image)
            }
        }
        for index in result.indices {
            result[index].images = images.filter { imageURLs(result[index]).contains($0.key) }
        }
        return result
    }

    private func imageURLs(_ entry: AgendaEntry) -> [URL] {
        switch content {
        case .current: [entry.highlighted?.banner].compactMap { $0 }
        case .upcoming: entry.upcoming.compactMap(\.iconURL)
        case .raids: entry.raids.compactMap(\.iconURL)
        case .lockScreen: []
        }
    }
}
