import XCTest

@testable import CalendarioCore

final class CoreTests: XCTestCase {
    let madrid = TimeZone(identifier: "Europe/Madrid")!
    var calendar: Calendar {
        var value = Calendar(identifier: .gregorian)
        value.timeZone = madrid
        return value
    }

    func at(_ text: String) -> Date { Feed.date(text, madrid)! }

    func make(_ id: String, _ type: String, _ start: String, _ end: String) -> PogoEvent {
        PogoEvent(id: id, name: id, type: type, start: at(start), end: at(end))
    }

    func row(
        _ id: String, _ type: String, _ name: String, _ start: String, _ end: String,
        extra: String = "{}"
    ) -> String {
        """
        {"eventID":"\(id)","name":"\(name)","eventType":"\(type)","link":"https://leekduck.com/events/\(id)/",
        "image":"https://cdn.leekduck.com/assets/img/events/a.jpg","start":\(start),"end":\(end),"extraData":\(extra)}
        """
    }

    func testParsesFloatingAndUTCTimes() throws {
        let json =
            "["
            + [
                row(
                    "h", "pokemon-spotlight-hour", "Delibird Spotlight Hour",
                    "\"2026-12-24T18:00:00.000\"", "\"2026-12-24T19:00:00.000\"",
                    extra:
                        #"{"spotlight":{"name":"Delibird","image":"https://cdn.leekduck.com/assets/img/p.png","bonus":"2× Catch XP"}}"#
                ),
                row(
                    "la", "pokemon-go-tour", "Pokémon GO Tour: Alola - Los Angeles 2027",
                    "\"2027-02-19T17:00:00.000Z\"", "\"2027-02-22T01:00:00.000Z\""),
            ].joined(separator: ",") + "]"
        let events = try Feed.parse(Data(json.utf8), timeZone: madrid)
        XCTAssertEqual(events.map(\.id), ["h", "la"])
        XCTAssertEqual(events[0].start, ISO8601DateFormatter().date(from: "2026-12-24T17:00:00Z"))
        XCTAssertEqual(events[0].bonus, "2× Catch XP")
        XCTAssertEqual(events[0].pokemon.first?.name, "Delibird")
        XCTAssertEqual(events[0].kind(calendar: calendar), .hour)
        XCTAssertEqual(events[1].start, ISO8601DateFormatter().date(from: "2027-02-19T17:00:00Z"))
        XCTAssertEqual(events[1].city, "Los Angeles")
        XCTAssertEqual(events[1].kind(calendar: calendar), .onsite)
    }

    func testInvalidRowsDoNotBreakTheRest() throws {
        let good = row("ok", "event", "Chingling", "\"2026-12-26T11:00:00.000\"", "\"2026-12-26T17:00:00.000\"")
        let noDates = row("nulo", "raid-hour", "Lugia Raid Hour", "null", "null")
        let league = row("liga", "go-battle-league", "Liga", "\"2026-12-26T11:00:00.000\"", "\"2026-12-27T11:00:00.000\"")
        let uncertain = row("x", "safari-zone", "Safari Zone: Sevilla", "\"2026-12-26T11:00:00.000\"", "\"2026-12-27T11:00:00.000\"")
        let json = "[{\"roto\":1},\(noDates),\(league),\(uncertain),\(good)]"
        XCTAssertEqual(try Feed.parse(Data(json.utf8), timeZone: madrid).map(\.id), ["ok"])
        XCTAssertThrowsError(try Feed.parse(Data("[]".utf8)))
    }

    func testOnlyTrustedURLs() {
        XCTAssertNil(Feed.imageURL("https://example.com/assets/img/a.png"))
        XCTAssertNil(Feed.imageURL("https://cdn.leekduck.com/otra/a.png"))
        XCTAssertEqual(
            Feed.imageURL("http://cdn.leekduck.com/assets/img/a.png")?.scheme, "https")
    }

    func testKindsAndMidnightEnd() {
        XCTAssertEqual(
            make("a", "event", "2026-12-26T11:00:00", "2026-12-27T00:00:00").kind(calendar: calendar),
            .daily)
        XCTAssertEqual(
            make("b", "event", "2026-12-26T11:00:00", "2026-12-27T01:00:00").kind(calendar: calendar),
            .weekly)
        XCTAssertEqual(
            make("c", "raid-battles", "2026-12-26T11:00:00", "2026-12-26T12:00:00")
                .kind(calendar: calendar), .rotation)
    }

    func testCurrentUpcomingAndDay() {
        let agenda = Agenda(
            [
                make("largo", "event", "2026-12-20T10:00:00", "2026-12-31T20:00:00"),
                make("hora", "raid-hour", "2026-12-25T18:00:00", "2026-12-25T19:00:00"),
                make("luego", "event", "2026-12-26T10:00:00", "2026-12-26T12:00:00"),
                make("jefe", "raid-battles", "2026-12-23T06:00:00", "2026-12-29T22:00:00"),
            ], calendar: calendar)
        let now = at("2026-12-25T18:30:00")
        XCTAssertEqual(agenda.current(at: now).map(\.id), ["hora", "largo"])
        XCTAssertEqual(agenda.current(at: at("2026-12-25T19:00:00")).map(\.id), ["largo"])
        XCTAssertEqual(agenda.upcoming(after: now).map(\.id), ["luego"])
        XCTAssertEqual(agenda.rotations(at: now).map(\.id), ["jefe"])
        XCTAssertEqual(agenda.onDay(at("2026-12-26T00:00:00")).map(\.id), ["largo", "luego"])
        XCTAssertEqual(
            agenda.timelineDates(from: now),
            [
                now, at("2026-12-25T19:00:00"), at("2026-12-26T00:00:00"),
                at("2026-12-26T10:00:00"), at("2026-12-26T12:00:00"),
            ])
    }

    func testMonthGridCoversMonthFromMonday() {
        for month in ["2026-12-15", "2027-02-10", "2027-03-28"] {
            let days = Agenda([], calendar: calendar).monthGrid(containing: at(month))
            XCTAssertEqual(days.count % 7, 0)
            XCTAssertEqual(calendar.component(.weekday, from: days[0]), 2)
            XCTAssertEqual(Set(days).count, days.count)
        }
        let december = Agenda([], calendar: calendar).monthGrid(containing: at("2026-12-15"))
        XCTAssertEqual(december.first, at("2026-11-30"))
        XCTAssertEqual(december.last, at("2027-01-03"))
    }

    private actor Script {
        var replies: [Result<(Data, Int), Error>]
        var calls = 0
        init(_ replies: [Result<(Data, Int), Error>]) { self.replies = replies }
        func next() throws -> (Data, Int) {
            calls += 1
            return try replies.removeFirst().get()
        }
    }

    func testRetriesThenKeepsLastGoodData() async throws {
        let folder = FileManager.default.temporaryDirectory.appending(path: UUID().uuidString)
        defer { try? FileManager.default.removeItem(at: folder) }
        let good = Data(
            "[\(row("ok", "event", "Evento", "\"2026-12-26T11:00:00.000\"", "\"2026-12-26T17:00:00.000\""))]"
                .utf8)
        let script = Script([
            .failure(URLError(.networkConnectionLost)), .success((good, 200)),
            .success((Data("[]".utf8), 200)), .success((Data(), 404)),
        ])
        let store = FeedStore(directory: folder, retryDelays: [0, 0]) { _ in
            try await script.next()
        }
        let first = await store.load()
        XCTAssertEqual(first?.events.map(\.id), ["ok"])
        XCTAssertEqual(first?.stale, false)
        // Una respuesta vacía y un 404 no borran lo guardado ni se reintentan.
        for _ in 0..<2 {
            let later = await store.load()
            XCTAssertEqual(later?.events.map(\.id), ["ok"])
            XCTAssertEqual(later?.stale, true)
        }
        let calls = await script.calls
        XCTAssertEqual(calls, 4)
    }
}
