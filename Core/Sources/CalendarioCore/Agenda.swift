import Foundation

/// Consultas sobre los eventos; sin interfaz ni red para poder probarlas.
public struct Agenda: Sendable {
    public let events: [PogoEvent]
    public let calendar: Calendar

    public init(_ events: [PogoEvent], calendar: Calendar = .current) {
        self.events = events
        self.calendar = calendar
    }

    /// Eventos sin las rotaciones ni la temporada, que se muestran aparte.
    public var main: [PogoEvent] {
        events.filter {
            let kind = $0.kind(calendar: calendar)
            return kind != .rotation && kind != .season
        }
    }

    /// Activos ahora; primero lo que antes termina.
    public func current(at now: Date) -> [PogoEvent] {
        main.filter { $0.start <= now && $0.end > now }
            .sorted { ($0.end, $0.id) < ($1.end, $1.id) }
    }

    public func upcoming(after now: Date) -> [PogoEvent] {
        main.filter { $0.start > now }.sorted { ($0.start, $0.id) < ($1.start, $1.id) }
    }

    /// Incursiones y pases vigentes, por tipo de rotación.
    public func rotations(at now: Date) -> [PogoEvent] {
        events.filter {
            $0.kind(calendar: calendar) == .rotation && $0.start <= now && $0.end > now
        }
        .sorted { ($0.rotationOrder, $0.end, $0.id) < ($1.rotationOrder, $1.end, $1.id) }
    }

    public func upcomingRotations(after now: Date) -> [PogoEvent] {
        events.filter { $0.kind(calendar: calendar) == .rotation && $0.start > now }
            .sorted { ($0.start, $0.rotationOrder, $0.id) < ($1.start, $1.rotationOrder, $1.id) }
    }

    public func season(at now: Date) -> PogoEvent? {
        events.first { $0.type == "season" && $0.start <= now && $0.end > now }
    }

    public func onDay(_ day: Date) -> [PogoEvent] {
        let from = calendar.startOfDay(for: day)
        guard let until = calendar.date(byAdding: .day, value: 1, to: from) else { return [] }
        return main.filter { $0.start < until && $0.end > from }
            .sorted { ($0.start, $0.id) < ($1.start, $1.id) }
    }

    /// Semanas completas (de lunes a domingo) que cubren el mes.
    public func monthGrid(containing date: Date) -> [Date] {
        var calendar = calendar
        calendar.firstWeekday = 2
        guard let month = calendar.dateInterval(of: .month, for: date),
            let first = calendar.dateInterval(of: .weekOfYear, for: month.start)?.start
        else { return [] }
        var days: [Date] = []
        var day = first
        while day < month.end || days.count % 7 != 0 {
            days.append(day)
            guard let next = calendar.date(byAdding: .day, value: 1, to: day) else { break }
            day = next
        }
        return days
    }

    /// Momentos en los que un widget debe redibujarse: ahora y cada inicio o fin próximo.
    public func timelineDates(from now: Date, hours: Double = 24, limit: Int = 12) -> [Date] {
        let horizon = now.addingTimeInterval(hours * 3600)
        var dates = Set(events.flatMap { [$0.start, $0.end] })
        if let midnight = calendar.date(
            byAdding: .day, value: 1, to: calendar.startOfDay(for: now))
        {
            dates.insert(midnight)
        }
        return [now] + dates.filter { $0 > now && $0 <= horizon }.sorted().prefix(limit - 1)
    }
}
