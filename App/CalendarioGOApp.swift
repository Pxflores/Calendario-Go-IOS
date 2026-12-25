import CalendarioCore
import SwiftUI
import WidgetKit

@MainActor
@Observable
final class AppModel {
    private(set) var agenda = Agenda([])
    private(set) var updated: Date?
    private(set) var loading = false
    private(set) var failed = false
    var opened: PogoEvent?
    private var pendingID: String?
    private let store = FeedStore()

    func start() async {
        if let saved = store.cached() { apply(saved) }
        await refresh(maxAge: 15 * 60)
    }

    func refresh(maxAge: TimeInterval = 0) async {
        guard !loading else { return }
        loading = true
        defer { loading = false }
        let previous = updated
        guard let snapshot = await store.load(maxAge: maxAge) else {
            failed = true
            return
        }
        apply(snapshot)
        if !snapshot.stale, snapshot.updated != previous {
            WidgetCenter.shared.reloadAllTimelines()
        }
    }

    private func apply(_ snapshot: Snapshot) {
        agenda = Agenda(snapshot.events)
        updated = snapshot.updated
        failed = snapshot.stale
        openPending()
    }

    func open(_ url: URL) {
        pendingID = URLComponents(url: url, resolvingAgainstBaseURL: false)?
            .queryItems?.first { $0.name == "id" }?.value
        openPending()
    }

    private func openPending() {
        guard let id = pendingID, let event = agenda.events.first(where: { $0.id == id }) else {
            return
        }
        pendingID = nil
        opened = event
    }
}

@main
struct CalendarioGOApp: App {
    @State private var model = AppModel()
    @Environment(\.scenePhase) private var phase

    var body: some Scene {
        WindowGroup {
            TabView {
                AgendaView().tabItem { Label("Agenda", systemImage: "list.bullet") }
                MonthView().tabItem { Label("Calendario", systemImage: "calendar") }
                RaidsView().tabItem { Label("Incursiones", systemImage: "bolt.fill") }
            }
            .tint(.oro)
            .environment(model)
            .environment(\.locale, Locale(identifier: "es_ES"))
            .preferredColorScheme(.dark)
            .sheet(item: $model.opened) { EventDetail(event: $0) }
            .onOpenURL { model.open($0) }
            .task { await model.start() }
            .onChange(of: phase) { _, new in
                if new == .active { Task { await model.refresh(maxAge: 30 * 60) } }
            }
        }
    }
}
