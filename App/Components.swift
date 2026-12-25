import CalendarioCore
import SwiftUI

struct RemoteImage: View {
    let url: URL?
    var maxPixel = 900
    @State private var image: CGImage?

    var body: some View {
        ZStack {
            Color.white.opacity(0.06)
            if let image {
                Image(decorative: image, scale: 1).resizable().scaledToFill()
            }
        }
        .task(id: url) {
            image = nil
            if let url { image = await ImageStore().image(for: url, maxPixel: maxPixel) }
        }
    }
}

struct EventRow: View {
    @Environment(AppModel.self) private var model
    let event: PogoEvent
    let now: Date

    var body: some View {
        Button {
            model.opened = event
        } label: {
            HStack(spacing: 12) {
                RemoteImage(url: event.banner, maxPixel: 400)
                    .frame(width: 84, height: 54)
                    .clipShape(RoundedRectangle(cornerRadius: 8))
                VStack(alignment: .leading, spacing: 3) {
                    Text(event.name).font(.subheadline.weight(.semibold)).lineLimit(2)
                    if event.start <= now && event.end > now {
                        Text("Termina en \(Text(event.end, style: .relative))")
                            .font(.caption).foregroundStyle(event.color)
                    } else {
                        Text(event.startText(relativeTo: now))
                            .font(.caption).foregroundStyle(event.color)
                    }
                    if let bonus = event.bonus {
                        Text(bonus).font(.caption2).foregroundStyle(.secondary)
                    }
                }
                Spacer(minLength: 0)
            }
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .accessibilityElement(children: .combine)
        .accessibilityAddTraits(.isButton)
        .listRowBackground(Color.tarjeta)
    }
}

/// Estado de la descarga, visible en todas las pantallas cuando hace falta.
struct StatusSection: View {
    @Environment(AppModel.self) private var model

    var body: some View {
        if model.agenda.events.isEmpty {
            Section {
                if model.loading {
                    HStack { ProgressView(); Text("Descargando eventos…") }
                } else {
                    ContentUnavailableView {
                        Label("Sin eventos", systemImage: "wifi.slash")
                    } description: {
                        Text("No se pudieron descargar. Comprueba la conexión.")
                    } actions: {
                        Button("Reintentar") { Task { await model.refresh() } }
                    }
                }
            }
            .listRowBackground(Color.tarjeta)
        } else if model.failed, let updated = model.updated {
            Section {
                Label(
                    "No se pudo actualizar. Datos del \(updated.formatted(date: .abbreviated, time: .shortened)).",
                    systemImage: "exclamationmark.triangle"
                )
                .font(.caption)
            }
            .listRowBackground(Color.tarjeta)
        }
    }
}

struct EventDetail: View {
    let event: PogoEvent
    @Environment(\.dismiss) private var dismiss

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: 16) {
                    RemoteImage(url: event.banner)
                        .frame(maxWidth: .infinity).frame(height: 190)
                        .clipShape(RoundedRectangle(cornerRadius: 14))
                    Text(event.typeLabel.uppercased())
                        .font(.caption.weight(.bold)).foregroundStyle(event.color)
                    Text(event.name).font(.title2.bold())
                    Label(event.rangeText, systemImage: "clock")
                    if let city = event.city {
                        Label("\(city) · hora de tu iPhone", systemImage: "mappin.and.ellipse")
                    }
                    if let bonus = event.bonus { Label(bonus, systemImage: "sparkles") }
                    if !event.pokemon.isEmpty {
                        LazyVGrid(columns: [GridItem(.adaptive(minimum: 80))], spacing: 12) {
                            ForEach(event.pokemon, id: \.self) { pokemon in
                                VStack {
                                    RemoteImage(url: pokemon.image, maxPixel: 200)
                                        .frame(width: 64, height: 64).clipShape(Circle())
                                    Text(pokemon.name).font(.caption)
                                        .multilineTextAlignment(.center)
                                }
                            }
                        }
                    }
                    if let link = event.link {
                        Link(destination: link) {
                            Label("Ver en Leek Duck", systemImage: "safari")
                                .frame(maxWidth: .infinity)
                        }
                        .buttonStyle(.borderedProminent)
                        .foregroundStyle(.black)
                    }
                }
                .padding()
            }
            .background(Color.fondo)
            .toolbar {
                ToolbarItem(placement: .confirmationAction) { Button("Cerrar") { dismiss() } }
            }
        }
        .tint(.oro)
        .preferredColorScheme(.dark)
    }
}
