import CalendarioCore
import SwiftUI

extension Color {
    static let fondo = Color(red: 0.067, green: 0.075, blue: 0.106)
    static let tarjeta = Color(red: 0.12, green: 0.125, blue: 0.185)
    static let oro = Color(red: 0.90, green: 0.73, blue: 0.39)
}

extension EventKind {
    var color: Color {
        switch self {
        case .hour: .oro
        case .daily: Color(red: 1.0, green: 0.55, blue: 0.45)
        case .weekly: Color(red: 0.45, green: 0.72, blue: 1.0)
        case .big: Color(red: 0.74, green: 0.60, blue: 1.0)
        case .onsite: Color(red: 0.37, green: 0.83, blue: 0.70)
        case .rotation: Color(red: 1.0, green: 0.50, blue: 0.62)
        case .season: .gray
        }
    }
}

extension PogoEvent {
    var color: Color { kind().color }

    /// «Hoy, 18:00», «Mañana, 10:00» o «sáb 9 ene, 14:00».
    func startText(relativeTo now: Date) -> String {
        let calendar = Calendar.current
        let time = start.formatted(date: .omitted, time: .shortened)
        if calendar.isDate(start, inSameDayAs: now) { return "Hoy, \(time)" }
        if let tomorrow = calendar.date(byAdding: .day, value: 1, to: now),
            calendar.isDate(start, inSameDayAs: tomorrow)
        {
            return "Mañana, \(time)"
        }
        return "\(Self.day(start)), \(time)"
    }

    var rangeText: String {
        let from = start.formatted(date: .omitted, time: .shortened)
        let to = end.formatted(date: .omitted, time: .shortened)
        if Calendar.current.isDate(start, inSameDayAs: end) {
            return "\(Self.day(start)), \(from) – \(to)"
        }
        return "\(Self.day(start)), \(from) – \(Self.day(end)), \(to)"
    }

    static func day(_ date: Date) -> String {
        date.formatted(
            Date.FormatStyle(locale: Locale(identifier: "es_ES"))
                .weekday(.abbreviated).day().month(.abbreviated))
    }

    var deepLink: URL {
        var parts = URLComponents()
        parts.scheme = "calendariogo"
        parts.host = "evento"
        parts.queryItems = [URLQueryItem(name: "id", value: id)]
        return parts.url ?? URL(string: "calendariogo://inicio")!
    }
}
