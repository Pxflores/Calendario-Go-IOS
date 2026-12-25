import CalendarioCore
import SwiftUI
import WidgetKit

@main
struct CalendarioGOWidgets: WidgetBundle {
    var body: some Widget {
        CurrentWidget()
        UpcomingWidget()
        RaidsWidget()
        LockScreenWidget()
    }
}

struct CurrentWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "actual", provider: AgendaProvider(content: .current)) {
            CurrentWidgetView(entry: $0)
        }
        .configurationDisplayName("Evento actual")
        .description("Lo que está activo y cuánto le queda.")
        .supportedFamilies([.systemSmall, .systemMedium])
    }
}

struct UpcomingWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "proximos", provider: AgendaProvider(content: .upcoming)) {
            UpcomingWidgetView(entry: $0)
        }
        .configurationDisplayName("Próximos eventos")
        .description("Los siguientes eventos con su fecha y hora.")
        .supportedFamilies([.systemSmall, .systemMedium, .systemLarge])
    }
}

struct RaidsWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "incursiones", provider: AgendaProvider(content: .raids)) {
            RaidsWidgetView(entry: $0)
        }
        .configurationDisplayName("Incursiones")
        .description("Jefes legendario, mega y oscuro vigentes.")
        .supportedFamilies([.systemSmall, .systemMedium])
    }
}

struct LockScreenWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "bloqueo", provider: AgendaProvider(content: .lockScreen)) {
            LockScreenView(entry: $0)
        }
        .configurationDisplayName("Próximo evento")
        .description("El siguiente evento en la pantalla de bloqueo.")
        .supportedFamilies([.accessoryRectangular, .accessoryInline, .accessoryCircular])
    }
}

struct WidgetPicture: View {
    let image: UIImage?

    var body: some View {
        if let image {
            Image(uiImage: image).resizable().widgetAccentedRenderingMode(.fullColor).scaledToFill()
        } else {
            Color.white.opacity(0.08)
        }
    }
}

struct EmptyMessage: View {
    let entry: AgendaEntry
    let text: String

    var body: some View {
        VStack(spacing: 6) {
            Image(systemName: entry.hasData ? "calendar" : "wifi.slash")
            Text(entry.hasData ? text : "Sin datos. Se reintentará en breve.")
                .font(.caption).multilineTextAlignment(.center)
        }
        .foregroundStyle(.secondary)
        .frame(maxWidth: .infinity, maxHeight: .infinity)
    }
}

struct CurrentWidgetView: View {
    let entry: AgendaEntry

    var body: some View {
        Group {
            if let event = entry.highlighted {
                let active = event.start <= entry.date
                VStack(alignment: .leading, spacing: 2) {
                    Text(active ? "AHORA" : "SIGUIENTE")
                        .font(.caption2.bold()).foregroundStyle(event.color)
                    Spacer(minLength: 0)
                    Text(event.name).font(.headline).lineLimit(3).minimumScaleFactor(0.8)
                    Text(active ? "Termina en" : "Empieza en").font(.caption2)
                    Text(active ? event.end : event.start, style: .relative)
                        .font(.callout.weight(.semibold)).monospacedDigit().lineLimit(1)
                        .minimumScaleFactor(0.7)
                }
                .foregroundStyle(.white)
                .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .leading)
                .containerBackground(for: .widget) {
                    ZStack {
                        Color.fondo
                        if let url = event.banner { WidgetPicture(image: entry.images[url]) }
                        // Velo suficiente para leer el texto sobre imágenes claras.
                        Color.black.opacity(0.62)
                    }
                }
                .widgetURL(event.deepLink)
            } else {
                EmptyMessage(entry: entry, text: "No hay eventos.")
                    .containerBackground(Color.fondo, for: .widget)
            }
        }
        .environment(\.locale, Locale(identifier: "es_ES"))
    }
}

struct UpcomingWidgetView: View {
    @Environment(\.widgetFamily) private var family
    let entry: AgendaEntry

    private var count: Int {
        switch family {
        case .systemLarge: 5
        case .systemMedium: 2
        default: 2
        }
    }

    var body: some View {
        Group {
            if entry.upcoming.isEmpty {
                EmptyMessage(entry: entry, text: "No hay próximos eventos.")
            } else {
                VStack(alignment: .leading, spacing: 8) {
                    Text("PRÓXIMOS").font(.caption2.bold()).foregroundStyle(Color.oro)
                    ForEach(entry.upcoming.prefix(count)) { event in
                        Link(destination: event.deepLink) { row(event) }
                    }
                    Spacer(minLength: 0)
                }
                .frame(maxWidth: .infinity, alignment: .leading)
            }
        }
        .foregroundStyle(.white)
        .containerBackground(Color.fondo, for: .widget)
        .widgetURL(entry.upcoming.first?.deepLink)
        .environment(\.locale, Locale(identifier: "es_ES"))
    }

    private func row(_ event: PogoEvent) -> some View {
        HStack(spacing: 8) {
            if family != .systemSmall {
                WidgetPicture(image: event.iconURL.flatMap { entry.images[$0] })
                    .frame(width: 40, height: 40).clipShape(RoundedRectangle(cornerRadius: 8))
            } else {
                Capsule().fill(event.color).frame(width: 3, height: 34)
            }
            VStack(alignment: .leading, spacing: 1) {
                Text(event.name).font(.caption.weight(.semibold))
                    .lineLimit(family == .systemSmall ? 2 : 1)
                Text(event.startText(relativeTo: entry.date))
                    .font(.caption2).foregroundStyle(event.color)
            }
        }
    }
}

struct RaidsWidgetView: View {
    @Environment(\.widgetFamily) private var family
    let entry: AgendaEntry

    var body: some View {
        Group {
            if entry.raids.isEmpty {
                EmptyMessage(entry: entry, text: "No hay incursiones publicadas.")
            } else if family == .systemSmall {
                VStack(alignment: .leading, spacing: 6) {
                    Text("INCURSIONES").font(.caption2.bold()).foregroundStyle(Color.oro)
                    ForEach(entry.raids.prefix(3)) { event in
                        HStack(spacing: 6) {
                            icon(event, size: 28)
                            VStack(alignment: .leading, spacing: 0) {
                                Text(event.bossNames).font(.caption.weight(.semibold)).lineLimit(1)
                                Text(event.rotationLabel).font(.caption2)
                                    .foregroundStyle(.secondary)
                            }
                        }
                    }
                    Spacer(minLength: 0)
                }
                .frame(maxWidth: .infinity, alignment: .leading)
            } else {
                HStack(alignment: .top, spacing: 8) {
                    ForEach(entry.raids) { event in
                        Link(destination: event.deepLink) {
                            VStack(spacing: 3) {
                                icon(event, size: 54)
                                Text(event.rotationLabel).font(.caption2)
                                    .foregroundStyle(Color.oro).lineLimit(1)
                                Text(event.bossNames).font(.caption.weight(.semibold))
                                    .lineLimit(2).multilineTextAlignment(.center)
                                    .minimumScaleFactor(0.8)
                                Text("hasta \(PogoEvent.day(event.end))").font(.caption2)
                                    .foregroundStyle(.secondary).lineLimit(1)
                                    .minimumScaleFactor(0.6)
                            }
                            .frame(maxWidth: .infinity)
                        }
                    }
                }
            }
        }
        .foregroundStyle(.white)
        .containerBackground(Color.fondo, for: .widget)
        .widgetURL(entry.raids.first?.deepLink)
        .environment(\.locale, Locale(identifier: "es_ES"))
    }

    private func icon(_ event: PogoEvent, size: CGFloat) -> some View {
        WidgetPicture(image: event.iconURL.flatMap { entry.images[$0] })
            .frame(width: size, height: size).clipShape(Circle())
    }
}

struct LockScreenView: View {
    @Environment(\.widgetFamily) private var family
    let entry: AgendaEntry

    var body: some View {
        Group {
            if let event = entry.upcoming.first {
                switch family {
                case .accessoryInline:
                    Text("\(event.startText(relativeTo: entry.date)) · \(event.name)")
                case .accessoryCircular:
                    ZStack {
                        AccessoryWidgetBackground()
                        VStack(spacing: 0) {
                            Text(event.start, format: .dateTime.day().month(.abbreviated))
                                .font(.caption2)
                            Text(event.start, format: .dateTime.hour().minute())
                                .font(.headline).minimumScaleFactor(0.6)
                        }
                        .padding(4)
                    }
                default:
                    VStack(alignment: .leading, spacing: 1) {
                        Text(event.startText(relativeTo: entry.date)).font(.caption.bold())
                            .widgetAccentable()
                        Text(event.name).font(.caption).lineLimit(2)
                    }
                    .frame(maxWidth: .infinity, alignment: .leading)
                }
            } else {
                Text(entry.hasData ? "Sin eventos" : "Sin datos").font(.caption)
            }
        }
        .containerBackground(.clear, for: .widget)
        .widgetURL(entry.upcoming.first?.deepLink)
        .environment(\.locale, Locale(identifier: "es_ES"))
    }
}
