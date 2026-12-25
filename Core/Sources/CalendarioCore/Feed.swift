import Foundation

public enum FeedError: Error, Equatable {
    case empty
    case http(Int)
    case tooLarge
}

/// Decodifica un elemento sin que uno inválido estropee el resto.
private struct Lossy<Value: Decodable>: Decodable {
    let value: Value?
    init(from decoder: Decoder) throws { value = try? Value(from: decoder) }
}

private struct Row: Decodable {
    let eventID: String
    let name: String
    let eventType: String
    let link: String?
    let image: String?
    let start: String?
    let end: String?
    let extraData: Lossy<Extra>?
}

private struct Extra: Decodable {
    struct Mon: Decodable {
        let name: String?
        let image: String?
    }
    struct Spotlight: Decodable {
        let name: String?
        let image: String?
        let bonus: String?
    }
    struct Raids: Decodable { let bosses: [Lossy<Mon>]? }
    struct Community: Decodable { let spawns: [Lossy<Mon>]? }

    let spotlight: Lossy<Spotlight>?
    let raidbattles: Lossy<Raids>?
    let communityday: Lossy<Community>?
}

public enum Feed {
    /// Tipos que se muestran; los demás (liga, investigaciones) se omiten como en Mi Calendario.
    static let featured: Set<String> = [
        "raid-hour", "event", "community-day", "community-day-classic", "raid-day",
        "hatch-day", "research-day", "max-battle-day", "pokemon-go-fest", "pokemon-go-tour",
        "safari-zone", "city-safari", "wild-area", "global-challenge", "global-event",
        "season", "go-pass", "raid-battles", "max-mondays", "pokemon-spotlight-hour",
    ]

    /// `timeZone` es la zona del jugador: las horas sin desfase son hora local.
    public static func parse(_ data: Data, timeZone: TimeZone = .current) throws -> [PogoEvent] {
        let rows = try JSONDecoder().decode([Lossy<Row>].self, from: data).compactMap(\.value)
        var seen = Set<String>()
        let events = rows.compactMap { event($0, timeZone) }.filter { seen.insert($0.id).inserted }
        guard !events.isEmpty else { throw FeedError.empty }
        return events.sorted { ($0.start, $0.id) < ($1.start, $1.id) }
    }

    private static func event(_ row: Row, _ zone: TimeZone) -> PogoEvent? {
        guard
            let startText = row.start, let endText = row.end,
            let start = date(startText, zone), let end = date(endText, zone), end > start
        else { return nil }
        let name = row.name.trimmingCharacters(in: .whitespacesAndNewlines)
        let lower = name.lowercased()
        guard !name.isEmpty,
            !["unannounced", "unconfirmed", "placeholder"].contains(where: { lower.contains($0) })
        else { return nil }

        var city: String?
        if PogoEvent.bigTypes.contains(row.eventType), !lower.contains("global") {
            // Presencial. Solo es fiable si la fuente da un instante exacto.
            guard hasOffset(startText), hasOffset(endText) else { return nil }
            city = cityName(name)
        }
        let isMaxDay = row.eventType == "max-battles" && lower.contains("max battle day")
        guard featured.contains(row.eventType) || isMaxDay else { return nil }

        let extra = row.extraData?.value
        let spotlight = extra?.spotlight?.value
        var pokemon: [Pokemon] = []
        if let spotlight, spotlight.image != nil {
            pokemon.append(Pokemon(name: spotlight.name ?? "", image: imageURL(spotlight.image)))
        }
        let others =
            (extra?.raidbattles?.value?.bosses ?? []) + (extra?.communityday?.value?.spawns ?? [])
        pokemon += others.compactMap(\.value).map {
            Pokemon(name: $0.name ?? "", image: imageURL($0.image))
        }
        return PogoEvent(
            id: row.eventID, name: name, type: row.eventType, start: start, end: end,
            link: safeURL(row.link, hosts: ["leekduck.com", "www.leekduck.com"]),
            banner: imageURL(row.image), pokemon: Array(pokemon.prefix(8)),
            bonus: spotlight?.bonus, city: city)
    }

    /// «Pokémon GO Tour: Alola - Los Angeles 2027» → «Los Angeles».
    static func cityName(_ name: String) -> String {
        guard let separator = name.range(of: " - ", options: .backwards) else { return "Presencial" }
        let city = name[separator.upperBound...]
            .replacingOccurrences(of: #"\s*\d{4}$"#, with: "", options: .regularExpression)
        return city.isEmpty ? "Presencial" : city
    }

    static func hasOffset(_ text: String) -> Bool {
        text.range(of: #"T.*(Z|[+-]\d{2}:\d{2})$"#, options: .regularExpression) != nil
    }

    static func date(_ text: String, _ zone: TimeZone) -> Date? {
        let clean = text.replacingOccurrences(of: #"\.\d+"#, with: "", options: .regularExpression)
        let formatter = DateFormatter()
        formatter.locale = Locale(identifier: "en_US_POSIX")
        formatter.calendar = Calendar(identifier: .gregorian)
        formatter.timeZone = zone
        if hasOffset(clean) {
            formatter.dateFormat = "yyyy-MM-dd'T'HH:mm:ssXXXXX"
        } else {
            formatter.dateFormat = clean.count == 10 ? "yyyy-MM-dd" : "yyyy-MM-dd'T'HH:mm:ss"
        }
        return formatter.date(from: clean)
    }

    static func imageURL(_ text: String?) -> URL? {
        guard
            let url = safeURL(
                text, hosts: ["cdn.leekduck.com", "leekduck.com", "www.leekduck.com"]),
            url.path.hasPrefix("/assets/img/")
        else { return nil }
        return url
    }

    /// Solo HTTPS y dominios conocidos.
    static func safeURL(_ text: String?, hosts: Set<String>) -> URL? {
        guard let text, var parts = URLComponents(string: text),
            let host = parts.host, hosts.contains(host),
            parts.user == nil, parts.port == nil,
            parts.scheme == "https" || parts.scheme == "http"
        else { return nil }
        parts.scheme = "https"
        return parts.url
    }
}
