import CalendarioCore
import SwiftUI

struct AgendaView: View {
    @Environment(AppModel.self) private var model

    var body: some View {
        NavigationStack {
            TimelineView(.everyMinute) { context in
                let now = context.date
                let current = model.agenda.current(at: now)
                let upcoming = model.agenda.upcoming(after: now)
                List {
                    StatusSection()
                    if let season = model.agenda.season(at: now) {
                        Section {
                            Button { model.opened = season } label: {
                                LabeledContent("Temporada", value: season.name)
                            }
                            .foregroundStyle(.primary)
                        }
                        .listRowBackground(Color.tarjeta)
                    }
                    if !current.isEmpty {
                        Section("Ahora") {
                            ForEach(current) { EventRow(event: $0, now: now) }
                        }
                    }
                    if !upcoming.isEmpty {
                        Section("Próximos") {
                            ForEach(upcoming) { EventRow(event: $0, now: now) }
                        }
                    }
                    Section {
                        Text(
                            "Datos e imágenes de Leek Duck a través de ScrapedDuck. App personal no oficial, sin relación con Niantic, Scopely ni The Pokémon Company."
                        )
                        .font(.caption2).foregroundStyle(.secondary)
                    }
                    .listRowBackground(Color.clear)
                }
            }
            .scrollContentBackground(.hidden)
            .background(Color.fondo)
            .refreshable { await model.refresh() }
            .navigationTitle("Calendario GO")
        }
    }
}

struct RaidsView: View {
    @Environment(AppModel.self) private var model

    var body: some View {
        NavigationStack {
            TimelineView(.everyMinute) { context in
                let now = context.date
                List {
                    StatusSection()
                    section("Ahora", model.agenda.rotations(at: now), now)
                    section("Próximamente", model.agenda.upcomingRotations(after: now), now)
                }
            }
            .scrollContentBackground(.hidden)
            .background(Color.fondo)
            .refreshable { await model.refresh() }
            .navigationTitle("Incursiones y pases")
        }
    }

    @ViewBuilder
    private func section(_ title: String, _ events: [PogoEvent], _ now: Date) -> some View {
        if !events.isEmpty {
            Section(title) {
                ForEach(events) { event in
                    Button { model.opened = event } label: {
                        HStack(spacing: 12) {
                            RemoteImage(
                                url: event.pokemon.first?.image ?? event.banner, maxPixel: 200
                            )
                            .frame(width: 52, height: 52).clipShape(Circle())
                            VStack(alignment: .leading, spacing: 3) {
                                Text(event.rotationLabel).font(.caption.weight(.bold))
                                    .foregroundStyle(event.color)
                                Text(event.bossNames).font(.subheadline.weight(.semibold))
                                Text(event.rangeText).font(.caption).foregroundStyle(.secondary)
                            }
                        }
                    }
                    .buttonStyle(.plain)
                    .listRowBackground(Color.tarjeta)
                }
            }
        }
    }
}

struct MonthView: View {
    @Environment(AppModel.self) private var model
    @State private var month = Date()
    @State private var selected = Date()
    private let calendar = Calendar.current
    private let columns = Array(repeating: GridItem(.flexible(), spacing: 4), count: 7)

    var body: some View {
        NavigationStack {
            List {
                Section {
                    header
                    LazyVGrid(columns: columns, spacing: 4) {
                        ForEach(Array("LMXJVSD".enumerated()), id: \.offset) { _, letter in
                            Text(String(letter)).font(.caption2.bold()).foregroundStyle(.secondary)
                        }
                        ForEach(model.agenda.monthGrid(containing: month), id: \.self) { cell($0) }
                    }
                }
                .listRowBackground(Color.tarjeta)
                .listRowSeparator(.hidden)
                let events = model.agenda.onDay(selected)
                Section(PogoEvent.day(selected)) {
                    if events.isEmpty {
                        Text("No hay eventos este día.").foregroundStyle(.secondary)
                            .listRowBackground(Color.tarjeta)
                    }
                    ForEach(events) { EventRow(event: $0, now: Date()) }
                }
                StatusSection()
            }
            .scrollContentBackground(.hidden)
            .background(Color.fondo)
            .refreshable { await model.refresh() }
            .navigationTitle("Calendario")
            .toolbar {
                Button("Hoy") {
                    month = Date()
                    selected = Date()
                }
            }
        }
    }

    private var header: some View {
        HStack {
            Button { move(-1) } label: { Image(systemName: "chevron.left").frame(width: 44, height: 44) }
                .accessibilityLabel("Mes anterior")
            Spacer()
            Text(
                month.formatted(
                    Date.FormatStyle(locale: Locale(identifier: "es_ES")).month(.wide).year())
            )
            .font(.headline)
            Spacer()
            Button { move(1) } label: { Image(systemName: "chevron.right").frame(width: 44, height: 44) }
                .accessibilityLabel("Mes siguiente")
        }
        .buttonStyle(.borderless)
    }

    private func move(_ value: Int) {
        guard let start = calendar.dateInterval(of: .month, for: month)?.start,
            let next = calendar.date(byAdding: .month, value: value, to: start)
        else { return }
        month = next
    }

    private func cell(_ day: Date) -> some View {
        let events = model.agenda.onDay(day)
        let isSelected = calendar.isDate(day, inSameDayAs: selected)
        let inMonth = calendar.isDate(day, equalTo: month, toGranularity: .month)
        return Button {
            selected = day
        } label: {
            VStack(spacing: 3) {
                Text("\(calendar.component(.day, from: day))")
                    .font(.callout.weight(calendar.isDateInToday(day) ? .heavy : .regular))
                    .foregroundStyle(
                        calendar.isDateInToday(day) ? Color.oro : inMonth ? .primary : .secondary)
                HStack(spacing: 2) {
                    ForEach(events.prefix(4)) { event in
                        Circle().fill(event.color).frame(width: 5, height: 5)
                    }
                }
                .frame(height: 5)
            }
            .frame(maxWidth: .infinity, minHeight: 44)
            .background(
                isSelected ? Color.oro.opacity(0.22) : .clear, in: RoundedRectangle(cornerRadius: 8))
        }
        .buttonStyle(.borderless)
        .accessibilityLabel(
            "\(PogoEvent.day(day)), \(events.count) \(events.count == 1 ? "evento" : "eventos")")
        .accessibilityAddTraits(isSelected ? .isSelected : [])
    }
}
