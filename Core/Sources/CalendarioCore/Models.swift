import Foundation

public struct Pokemon: Hashable, Sendable {
    public let name: String
    public let image: URL?

    public init(name: String, image: URL?) {
        self.name = name
        self.image = image
    }
}

/// Clasificación de los eventos, igual que en Mi Calendario.
public enum EventKind: String, CaseIterable, Sendable {
    case hour, daily, weekly, big, onsite, rotation, season

    public var title: String {
        switch self {
        case .hour: "Horas especiales"
        case .daily: "Días especiales"
        case .weekly: "Eventos"
        case .big: "Grandes eventos"
        case .onsite: "Presenciales"
        case .rotation: "Incursiones y pases"
        case .season: "Temporada"
        }
    }
}

public struct PogoEvent: Identifiable, Hashable, Sendable {
    public let id: String
    public let name: String
    public let type: String
    public let start: Date
    public let end: Date
    public let link: URL?
    public let banner: URL?
    public let pokemon: [Pokemon]
    public let bonus: String?
    /// Ciudad de los eventos presenciales.
    public let city: String?

    public init(
        id: String, name: String, type: String, start: Date, end: Date,
        link: URL? = nil, banner: URL? = nil, pokemon: [Pokemon] = [],
        bonus: String? = nil, city: String? = nil
    ) {
        self.id = id
        self.name = name
        self.type = type
        self.start = start
        self.end = end
        self.link = link
        self.banner = banner
        self.pokemon = pokemon
        self.bonus = bonus
        self.city = city
    }

    static let bigTypes: Set<String> = [
        "pokemon-go-tour", "pokemon-go-fest", "wild-area", "safari-zone", "city-safari",
    ]

    public func kind(calendar: Calendar = .current) -> EventKind {
        if city != nil { return .onsite }
        if Self.bigTypes.contains(type) { return .big }
        if type == "season" { return .season }
        if type == "raid-battles" || type == "go-pass" { return .rotation }
        if end.timeIntervalSince(start) <= 90 * 60 { return .hour }
        return calendar.isDate(start, inSameDayAs: lastMoment) ? .daily : .weekly
    }

    /// Un final a las 00:00 pertenece al día anterior.
    var lastMoment: Date { max(start, end.addingTimeInterval(-1)) }

    /// Nombre corto para incursiones y pases: los jefes o, si no hay, el nombre.
    public var bossNames: String {
        let names = pokemon.map(\.name).filter { !$0.isEmpty }
        return type == "raid-battles" && !names.isEmpty ? names.joined(separator: ", ") : name
    }

    public var rotationLabel: String {
        let text = name.lowercased()
        if type == "go-pass" { return "Pase GO" }
        if text.contains("shadow raid") { return "Oscuro" }
        if text.contains("mega raid") { return "Mega" }
        if text.contains("5-star raid") { return "Legendario" }
        return "Incursiones"
    }

    var rotationOrder: Int {
        ["Legendario", "Mega", "Oscuro", "Incursiones", "Pase GO"].firstIndex(of: rotationLabel) ?? 9
    }

    public var typeLabel: String {
        if name.localizedCaseInsensitiveContains("hatch day") { return "Día de eclosión" }
        if name.localizedCaseInsensitiveContains("max battle day") { return "Día de Combates Max" }
        return Self.typeLabels[type] ?? "Evento"
    }

    static let typeLabels: [String: String] = [
        "community-day": "Día de la Comunidad",
        "community-day-classic": "Día de la Comunidad clásico",
        "raid-hour": "Hora de incursiones",
        "raid-day": "Día de incursiones",
        "raid-battles": "Incursiones",
        "pokemon-spotlight-hour": "Hora del Pokémon destacado",
        "max-mondays": "Lunes Dinamax",
        "max-battles": "Combates Max",
        "season": "Temporada",
        "go-pass": "Pase GO",
        "pokemon-go-tour": "GO Tour",
        "pokemon-go-fest": "GO Fest",
        "safari-zone": "Safari Zone",
        "city-safari": "Safari de Ciudad",
        "wild-area": "Área Silvestre",
    ]
}
