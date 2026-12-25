// Variables used by Scriptable.
// These must be at the very top of the file. Do not edit.
// icon-color: deep-purple; icon-glyph: calendar-alt;

// Calendario GO: widgets de Pokémon GO en español.
// Parámetro del widget: actual, proximos, incursiones o bloqueo.
// Datos: ScrapedDuck (https://github.com/bigfoott/ScrapedDuck), a partir de Leek Duck.

// ---------------------------------------------------------------------------
// Lógica. Sin interfaz ni API de Scriptable, para poder probarla con Node.
// Mismas reglas que Core/Sources/CalendarioCore.
// ---------------------------------------------------------------------------
const Core = (() => {
  const SOURCE = "https://raw.githubusercontent.com/bigfoott/ScrapedDuck/data/events.json"
  const RAIDS_SOURCE = "https://raw.githubusercontent.com/bigfoott/ScrapedDuck/data/raids.json"
  const MINUTE = 60 * 1000
  const HOUR = 60 * MINUTE
  const MAX_LENGTH = 5000000

  // Los demás tipos (liga, investigaciones) se omiten.
  const FEATURED = new Set([
    "raid-hour", "event", "community-day", "community-day-classic", "raid-day",
    "hatch-day", "research-day", "max-battle-day", "pokemon-go-fest", "pokemon-go-tour",
    "safari-zone", "city-safari", "wild-area", "global-challenge", "global-event",
    "season", "go-pass", "raid-battles", "max-mondays", "pokemon-spotlight-hour",
  ])
  const BIG = new Set([
    "pokemon-go-tour", "pokemon-go-fest", "wild-area", "safari-zone", "city-safari",
  ])
  const TYPE_LABELS = {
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
  }
  const RAID_ORDER = ["Legendario", "Mega", "Oscuro", "Incursiones"]
  const WEEKDAYS = ["dom", "lun", "mar", "mié", "jue", "vie", "sáb"]
  const MONTHS = [
    "ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sept", "oct", "nov", "dic",
  ]

  const MONTH_NAMES = [
    "Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio", "Julio", "Agosto", "Septiembre",
    "Octubre", "Noviembre", "Diciembre",
  ]

  // --- Lectura de los datos ---

  const DATE =
    /^(\d{4})-(\d\d)-(\d\d)(?:T(\d\d):(\d\d):(\d\d)(?:\.\d+)?(?:(Z)|([+-])(\d\d):(\d\d))?)?$/

  function hasOffset(text) {
    return typeof text === "string" && /T.*(Z|[+-]\d\d:\d\d)$/.test(text)
  }

  /** Sin desfase es hora local del iPhone. Devuelve null si la fecha no existe. */
  function parseDate(text) {
    const match = typeof text === "string" ? DATE.exec(text) : null
    if (!match) return null
    const [year, month, day, hour, minute, second] = match.slice(1, 7).map((n) => Number(n || 0))
    // Date acepta «30 de febrero» y lo pasa a marzo: se comprueba que no haya cambiado.
    const utc = new Date(Date.UTC(year, month - 1, day, hour, minute, second))
    if (utc.getUTCMonth() !== month - 1 || utc.getUTCDate() !== day ||
        hour > 23 || minute > 59 || second > 59) return null
    if (match[7]) return utc
    if (match[8]) {
      const offset = (Number(match[9]) * 60 + Number(match[10])) * MINUTE
      return new Date(utc.getTime() + (match[8] === "+" ? -offset : offset))
    }
    return new Date(year, month - 1, day, hour, minute, second)
  }

  /** Solo HTTPS y dominios conocidos; sin usuario ni puerto. Scriptable no tiene `URL`. */
  function safeURL(text, hosts) {
    const match = typeof text === "string" ? /^https?:\/\/([a-z0-9.-]+)(\/[^\s\\]*)?$/.exec(text) : null
    return match && hosts.includes(match[1]) ? `https://${match[1]}${match[2] || "/"}` : null
  }

  const linkURL = (text) => safeURL(text, ["leekduck.com", "www.leekduck.com"])

  function imageURL(text) {
    const url = safeURL(text, ["cdn.leekduck.com", "leekduck.com", "www.leekduck.com"])
    return url && /^https:\/\/[^/]+\/assets\/img\//.test(url) && !url.includes("..") ? url : null
  }

  /** «Pokémon GO Tour: Alola - Los Angeles 2027» → «Los Angeles». */
  function cityName(name) {
    const index = name.lastIndexOf(" - ")
    if (index < 0) return "Presencial"
    return name.slice(index + 3).replace(/\s*\d{4}$/, "") || "Presencial"
  }

  const isObject = (value) => value !== null && typeof value === "object" && !Array.isArray(value)
  const objects = (value) => (Array.isArray(value) ? value.filter(isObject) : [])
  const string = (value) => (typeof value === "string" ? value : "")

  function parseEvent(row) {
    if (!isObject(row) || !string(row.eventID) || !string(row.eventType)) return null
    const start = parseDate(row.start)
    const end = parseDate(row.end)
    if (!start || !end || end <= start) return null
    const name = string(row.name).trim()
    const lower = name.toLowerCase()
    if (!name || /unannounced|unconfirmed|placeholder/.test(lower)) return null

    const type = row.eventType
    let city = null
    if (BIG.has(type) && !lower.includes("global")) {
      // Presencial: solo es fiable si la fuente da un instante exacto.
      if (!hasOffset(row.start) || !hasOffset(row.end)) return null
      city = cityName(name)
    }
    const isMaxDay = type === "max-battles" && lower.includes("max battle day")
    if (!FEATURED.has(type) && !isMaxDay) return null

    const extra = isObject(row.extraData) ? row.extraData : {}
    const spotlight = isObject(extra.spotlight) && string(extra.spotlight.image) ? [extra.spotlight] : []
    const pokemon = [
      ...spotlight,
      ...objects(isObject(extra.raidbattles) ? extra.raidbattles.bosses : null),
      ...objects(isObject(extra.communityday) ? extra.communityday.spawns : null),
    ].slice(0, 8).map((mon) => ({ name: string(mon.name), image: imageURL(mon.image) }))

    return {
      id: row.eventID, name, type, start, end, city, pokemon,
      link: linkURL(row.link), banner: imageURL(row.image),
    }
  }

  const compare = (a, b) => (a < b ? -1 : a > b ? 1 : 0)
  const byStart = (a, b) => a.start - b.start || compare(a.id, b.id)
  const byEnd = (a, b) => a.end - b.end || compare(a.id, b.id)

  /** Lanza un error si no hay ningún evento válido; las filas inválidas se omiten. */
  function parseFeed(text) {
    const rows = JSON.parse(text)
    const events = new Map()
    for (const row of Array.isArray(rows) ? rows : []) {
      const event = parseEvent(row)
      if (event && !events.has(event.id)) events.set(event.id, event)
    }
    if (!events.size) throw new Error("La fuente no contiene eventos válidos")
    return [...events.values()].sort(byStart)
  }

  // --- PC de los jefes de incursión ---

  const WEATHER = {
    "sunny": "soleado", "rainy": "lluvia", "partly cloudy": "parcialmente nublado",
    "cloudy": "nublado", "windy": "viento", "snow": "nieve", "fog": "niebla",
  }

  /** Número de Pokédex a partir de «pokemon_icon_249_00.png» o «pm249.icon.png». */
  function dexNumber(url) {
    const match = /\/(?:pokemon_icon_|pm)0*(\d+)[_.][^/]*$/.exec(url || "")
    return match ? Number(match[1]) : null
  }

  /** Forma entre paréntesis: «Tornadus (Therian)» → «therian». */
  const formName = (name) => (/\(([^)]*)\)/.exec(name) || ["", ""])[1].toLowerCase().replace(/\s*form[ea]?$/, "")

  /**
   * Jefes actuales con el PC del 100 %: el máximo a nivel 20 y, con clima a favor, a nivel 25.
   * Lanza un error si no hay ninguno válido.
   */
  function parseRaids(text) {
    const bosses = objects(JSON.parse(text)).flatMap((row) => {
      const name = string(row.name)
      const tier = string(row.tier)
      const dex = dexNumber(imageURL(row.image))
      const power = isObject(row.combatPower) ? row.combatPower : {}
      const [normal, boosted] = [power.normal, power.boosted].map((range) =>
        (isObject(range) && Number.isInteger(range.max) ? range.max : 0))
      if (!name || !dex || normal <= 0 || boosted <= normal) return []
      const label = /^shadow /i.test(name) ? "Oscuro"
        : /mega/i.test(tier) ? "Mega" : /^5-star/i.test(tier) ? "Legendario" : "Incursiones"
      const weather = objects(row.boostedWeather).map((item) => WEATHER[item.name]).filter(Boolean)
      return [{ name, dex, label, normal, boosted, weather }]
    })
    if (!bosses.length) throw new Error("La fuente no contiene jefes válidos")
    return bosses
  }

  /** PC de cada jefe de una incursión. Omite los que no se identifican con seguridad. */
  function perfectCP(event, bosses) {
    return event.pokemon.flatMap((mon) => {
      const dex = dexNumber(mon.image)
      const form = formName(mon.name)
      const found = bosses.filter((boss) => boss.dex === dex && boss.label === raidLabel(event) &&
        (form ? boss.name.toLowerCase().includes(form) : !formName(boss.name)))
      if (!dex || !found.length || found.some((boss) => boss.normal !== found[0].normal)) return []
      return [{ name: mon.name, normal: found[0].normal, boosted: found[0].boosted, weather: found[0].weather }]
    })
  }

  // --- Consultas ---

  const addDays = (date, days) =>
    new Date(date.getFullYear(), date.getMonth(), date.getDate() + days)
  const sameDay = (a, b) => addDays(a, 0).getTime() === addDays(b, 0).getTime()

  function kind(event) {
    if (event.city) return "onsite"
    if (BIG.has(event.type)) return "big"
    if (event.type === "season") return "season"
    if (event.type === "raid-battles" || event.type === "go-pass") return "rotation"
    if (event.end - event.start <= 90 * MINUTE) return "hour"
    // Un final a las 00:00 pertenece al día anterior.
    return sameDay(event.start, new Date(event.end.getTime() - 1000)) ? "daily" : "weekly"
  }

  const isActive = (event, now) => event.start <= now && event.end > now
  const touchesDay = (event, day) => event.start < addDays(day, 1) && event.end > addDays(day, 0)
  const isMain = (event) => !["rotation", "season"].includes(kind(event))

  /** Activos ahora, sin rotaciones ni temporada; primero lo que antes termina. */
  const current = (events, now) =>
    events.filter((event) => isMain(event) && isActive(event, now)).sort(byEnd)

  const upcoming = (events, now) =>
    events.filter((event) => isMain(event) && event.start > now).sort(byStart)

  function raidLabel(event) {
    const text = event.name.toLowerCase()
    if (text.includes("shadow raid")) return "Oscuro"
    if (text.includes("mega raid")) return "Mega"
    if (text.includes("5-star raid")) return "Legendario"
    return "Incursiones"
  }

  const byRaid = (a, b) =>
    RAID_ORDER.indexOf(raidLabel(a)) - RAID_ORDER.indexOf(raidLabel(b)) || byEnd(a, b)

  const raids = (events, now) =>
    events
      .filter((event) => event.type === "raid-battles" && isActive(event, now))
      .sort(byRaid)

  /** Eventos que tocan un día, sin rotaciones ni temporada. */
  const onDay = (events, day) =>
    events.filter((event) => isMain(event) && touchesDay(event, day)).sort(byStart)

  const raidsOnDay = (events, day) =>
    events.filter((event) => event.type === "raid-battles" && touchesDay(event, day)).sort(byRaid)

  /** Semanas completas, de lunes a domingo, que cubren el mes. */
  function monthGrid(date) {
    const year = date.getFullYear()
    const month = date.getMonth()
    const before = (new Date(year, month, 1).getDay() + 6) % 7
    const length = new Date(year, month + 1, 0).getDate()
    return Array.from({ length: Math.ceil((before + length) / 7) * 7 },
      (_, index) => new Date(year, month, 1 - before + index))
  }

  /** Primer día de cada mes, desde el actual hasta el del último evento (12 como máximo). */
  function months(events, now) {
    const last = events.filter(isMain).reduce((max, event) => (event.end > max ? event.end : max), now)
    const result = []
    let month = new Date(now.getFullYear(), now.getMonth(), 1)
    while (result.length < 12 && (!result.length || month < last)) {
      result.push(month)
      month = new Date(month.getFullYear(), month.getMonth() + 1, 1)
    }
    return result
  }

  /** Los jefes o, si la fuente no los da, el nombre del evento. */
  const bossNames = (event) =>
    event.pokemon.map((mon) => mon.name).filter(Boolean).join(", ") || event.name

  /** Para los widgets: con varios jefes omite la forma, «Tornadus (Therian)» → «Tornadus». */
  function shortBossNames(event) {
    const names = event.pokemon.map((mon) => mon.name).filter(Boolean)
    if (names.length < 2) return bossNames(event)
    return names.map((name) => name.replace(/\s*\([^)]*\)/g, "") || name).join(", ")
  }

  /** Momento a partir del cual conviene redibujar: un inicio, un fin, la medianoche o el plazo. */
  function nextRefresh(events, now, fresh) {
    const limit = now.getTime() + (fresh ? 4 * HOUR : 30 * MINUTE)
    const times = events.flatMap((event) => [event.start.getTime(), event.end.getTime()])
    times.push(addDays(now, 1).getTime())
    return new Date(times.reduce((min, t) => (t > now.getTime() && t < min ? t : min), limit))
  }

  // --- Textos ---

  function typeLabel(event) {
    const text = event.name.toLowerCase()
    if (text.includes("hatch day")) return "Día de eclosión"
    if (text.includes("max battle day")) return "Día de Combates Max"
    const label = TYPE_LABELS[event.type] || "Evento"
    return event.city ? `${label} · ${event.city}` : label
  }

  const timeText = (date) => `${date.getHours()}:${String(date.getMinutes()).padStart(2, "0")}`
  const shortDay = (date) => `${date.getDate()} ${MONTHS[date.getMonth()]}`

  /** «hoy», «mañana» o «sáb 9 ene»; con año solo si está a más de 300 días. */
  function dayText(date, now) {
    if (sameDay(date, now)) return "hoy"
    if (sameDay(date, addDays(now, 1))) return "mañana"
    const far = Math.abs(date - now) > 300 * 24 * HOUR
    return `${WEEKDAYS[date.getDay()]} ${shortDay(date)}${far ? ` ${date.getFullYear()}` : ""}`
  }

  const momentText = (date, now) => `${dayText(date, now)}, ${timeText(date)}`

  const monthText = (date) => `${MONTH_NAMES[date.getMonth()]} ${date.getFullYear()}`

  /** «sáb 26 dic, 11:00 – 17:00» o «mar 22 dic, 10:00 – lun 28 dic, 20:00». */
  function rangeText(event) {
    const day = (date) => `${WEEKDAYS[date.getDay()]} ${shortDay(date)}`
    const end = sameDay(event.start, event.end) ? "" : `${day(event.end)}, `
    return `${day(event.start)}, ${timeText(event.start)} – ${end}${timeText(event.end)}`
  }

  // --- Parámetro del widget ---

  const WIDGETS = ["actual", "proximos", "incursiones", "bloqueo"]

  /** Devuelve el widget pedido o null si el parámetro no existe. */
  function widgetName(parameter, family) {
    // La pantalla de bloqueo solo tiene un widget.
    if (string(family).startsWith("accessory")) return "bloqueo"
    const text = String(parameter == null ? "" : parameter)
      .trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    if (!text) return "actual"
    return WIDGETS.includes(text) ? text : null
  }

  // --- Descarga y últimos datos guardados ---

  const isTransient = (status) => status === 429 || status >= 500

  async function download(io, url) {
    const delays = [800, 2000]
    for (let attempt = 0; ; attempt++) {
      let failure
      try {
        const { status, text } = await io.request(url)
        if (status === 200) {
          if (text.length > MAX_LENGTH) throw Object.assign(new Error("Respuesta demasiado grande"), { final: true })
          return text
        }
        failure = Object.assign(new Error(`HTTP ${status}`), { final: !isTransient(status) })
      } catch (error) {
        failure = error
      }
      if (failure.final || attempt >= delays.length) throw failure
      await io.sleep(delays[attempt])
    }
  }

  function readSaved(io, parse) {
    try {
      const { saved, body } = JSON.parse(io.read())
      const updated = new Date(saved)
      if (isNaN(updated)) return null
      return { value: parse(body), updated, stale: false }
    } catch (error) {
      return null // Sin copia o copia dañada: se descarga de nuevo.
    }
  }

  /**
   * Descarga y, si algo falla, devuelve lo guardado con `stale`. Null si no hay nada.
   * `io` aporta request(url), sleep(ms), read(), write(text) y now().
   * Se guarda el texto original para reinterpretar las horas locales si cambia la zona.
   */
  async function loadSource(io, maxAge, url, parse) {
    const saved = readSaved(io, parse)
    const age = saved ? io.now() - saved.updated : Infinity
    if (age >= 0 && age < maxAge) return saved
    try {
      const body = await download(io, url)
      const value = parse(body) // Una respuesta inválida no sustituye a lo guardado.
      const updated = io.now()
      try {
        io.write(JSON.stringify({ saved: updated.getTime(), body }))
      } catch (error) {
        console.warn(`No se pudieron guardar los datos: ${error}`)
      }
      return { value, updated, stale: false }
    } catch (error) {
      console.warn(`Descarga fallida: ${error}`)
      return saved ? { ...saved, stale: true } : null
    }
  }

  async function load(io, maxAge) {
    const result = await loadSource(io, maxAge, SOURCE, parseFeed)
    return result && { events: result.value, updated: result.updated, stale: result.stale }
  }

  /** Lista vacía si no hay datos: el calendario funciona igual sin los PC. */
  async function loadRaids(io, maxAge) {
    const result = await loadSource(io, maxAge, RAIDS_SOURCE, parseRaids)
    return result ? result.value : []
  }

  return {
    SOURCE, MINUTE, parseDate, safeURL, imageURL, linkURL, cityName, parseFeed, kind, current,
    upcoming, raids, raidLabel, bossNames, shortBossNames, nextRefresh, typeLabel, timeText, shortDay, dayText,
    momentText, monthText, rangeText, sameDay, onDay, raidsOnDay, byRaid, isMain, monthGrid, months, widgetName, load,
    RAIDS_SOURCE, parseRaids, perfectCP, loadRaids,
  }
})()

// ---------------------------------------------------------------------------
// Interfaz (Scriptable)
// ---------------------------------------------------------------------------

const COLORS = {
  background: "#11131b", gold: "#e6ba63", muted: "#a9acb8", overImage: "#e8e9ef",
  hour: "#e6ba63", daily: "#ff8c73", weekly: "#73b8ff", big: "#bd99ff",
  onsite: "#5ed4b3", rotation: "#ff809e", season: "#a9acb8",
}

function capitalize(text) {
  return text.charAt(0).toUpperCase() + text.slice(1)
}

/** Acceso a red y archivos que usa Core.load. */
function scriptableIO(timeout, file = "calendario-go.json") {
  const files = FileManager.local()
  const path = files.joinPath(files.documentsDirectory(), file)
  return {
    now: () => new Date(),
    sleep: (ms) => new Promise((resolve) => Timer.schedule(ms, false, resolve)),
    read: () => files.readString(path),
    write: (text) => files.writeString(path, text),
    request: async (url) => {
      const request = new Request(url)
      request.timeoutInterval = timeout
      const text = await request.loadString()
      return { status: request.response.statusCode, text }
    },
  }
}

/** Imagen reducida (los widgets tienen poca memoria) y guardada en la caché del iPhone. */
async function loadImage(url, maxSide) {
  if (!url) return null
  try {
    const files = FileManager.local()
    const name = `calendario-go-${maxSide}-${url.replace(/[^A-Za-z0-9]+/g, "_").slice(-150)}.png`
    const path = files.joinPath(files.cacheDirectory(), name)
    if (files.fileExists(path)) {
      const saved = files.readImage(path)
      if (saved) return saved
    }
    const request = new Request(url)
    request.timeoutInterval = 6
    const original = await request.loadImage()
    if (request.response.statusCode !== 200) return null
    const { width, height } = original.size
    const scale = Math.min(1, maxSide / Math.max(width, height))
    const context = new DrawContext()
    context.size = new Size(Math.round(width * scale), Math.round(height * scale))
    context.respectScreenScale = false
    context.opaque = false
    context.drawImageInRect(original, new Rect(0, 0, context.size.width, context.size.height))
    const image = context.getImage()
    files.writeImage(path, image)
    return image
  } catch (error) {
    console.warn(`Imagen no disponible: ${error}`)
    return null
  }
}

/** Oscurece el banner para que el texto se lea sobre imágenes claras. */
function darken(image) {
  const context = new DrawContext()
  const area = new Rect(0, 0, image.size.width, image.size.height)
  context.size = image.size
  context.respectScreenScale = false
  context.drawImageInRect(image, area)
  context.setFillColor(new Color("#000000", 0.62))
  context.fillRect(area)
  return context.getImage()
}

function addText(parent, text, font, color, lines = 1) {
  const item = parent.addText(text)
  item.font = font
  item.textColor = new Color(color)
  item.lineLimit = lines
  item.minimumScaleFactor = 0.8
  return item
}

function addHeader(widget, title, color, stale) {
  const row = widget.addStack()
  row.centerAlignContent()
  addText(row, title, Font.boldSystemFont(11), color)
  row.addSpacer()
  if (stale) addText(row, "sin red", Font.systemFont(10), COLORS.muted)
}

function addMessage(widget, text) {
  widget.addSpacer()
  addText(widget, text, Font.systemFont(13), COLORS.muted, 5).centerAlignText()
  widget.addSpacer()
}

function addIcon(parent, image, side) {
  const box = parent.addStack()
  box.size = new Size(side, side)
  box.cornerRadius = 8
  box.backgroundColor = new Color("#ffffff", 0.08)
  box.centerAlignContent()
  if (!image) return
  const item = box.addImage(image)
  item.imageSize = new Size(side, side)
  item.applyFittingContentMode()
}

const iconURL = (event) => (event.pokemon[0] && event.pokemon[0].image) || event.banner

async function drawCurrent(widget, data, now) {
  const active = Core.current(data.events, now)[0]
  const event = active || Core.upcoming(data.events, now)[0]
  if (!event) return addMessage(widget, "No hay eventos.")
  const limit = active ? event.end : event.start
  const banner = await loadImage(event.banner, 480)
  if (banner) widget.backgroundImage = darken(banner)
  addHeader(widget, active ? "AHORA" : "SIGUIENTE", COLORS[Core.kind(event)], data.stale)
  widget.addSpacer()
  addText(widget, event.name, Font.semiboldSystemFont(15), "#ffffff", 3)
  widget.addSpacer(3)
  addText(widget, active ? "Termina en" : "Empieza en", Font.systemFont(11), COLORS.overImage)
  // La cuenta avanza sola; la hora fija sigue siendo correcta si iOS tarda en refrescar.
  const countdown = widget.addDate(limit)
  countdown.applyRelativeStyle()
  countdown.font = Font.semiboldSystemFont(15)
  countdown.textColor = new Color("#ffffff")
  countdown.lineLimit = 1
  countdown.minimumScaleFactor = 0.6
  addText(widget, capitalize(Core.momentText(limit, now)), Font.systemFont(11), COLORS.overImage)
}

async function drawUpcoming(widget, data, now, family) {
  const events = Core.upcoming(data.events, now).slice(0, family === "large" ? 6 : 2)
  if (!events.length) return addMessage(widget, "No hay próximos eventos.")
  const small = family === "small"
  const icons = small ? [] : await Promise.all(events.map((event) => loadImage(iconURL(event), 140)))
  addHeader(widget, "PRÓXIMOS", COLORS.gold, data.stale)
  events.forEach((event, index) => {
    widget.addSpacer(small ? 6 : 8)
    const row = widget.addStack()
    row.centerAlignContent()
    row.spacing = 8
    if (!small) addIcon(row, icons[index], 42)
    const texts = row.addStack()
    texts.layoutVertically()
    addText(texts, event.name, Font.semiboldSystemFont(small ? 12 : 13), "#ffffff", small ? 2 : 1)
    const moment = capitalize(Core.momentText(event.start, now))
    addText(texts, small ? moment : `${moment} · ${Core.typeLabel(event)}`,
      Font.systemFont(11), COLORS[Core.kind(event)])
    row.addSpacer()
  })
  widget.addSpacer()
}

async function drawRaids(widget, data, now, family) {
  const small = family === "small"
  const events = Core.raids(data.events, now).slice(0, small ? 3 : 4)
  if (!events.length) return addMessage(widget, "No hay incursiones publicadas.")
  const icons = await Promise.all(events.map((event) => loadImage(iconURL(event), 140)))
  addHeader(widget, "INCURSIONES", COLORS.gold, data.stale)
  if (small) {
    events.forEach((event, index) => {
      widget.addSpacer(5)
      const row = widget.addStack()
      row.centerAlignContent()
      row.spacing = 6
      addIcon(row, icons[index], 28)
      const texts = row.addStack()
      texts.layoutVertically()
      addText(texts, Core.shortBossNames(event), Font.semiboldSystemFont(12), "#ffffff")
      addText(texts, `${Core.raidLabel(event)} · ${Core.shortDay(event.end)}`,
        Font.systemFont(10), COLORS.muted)
      row.addSpacer()
    })
    widget.addSpacer()
    return
  }
  widget.addSpacer(6)
  const columns = widget.addStack()
  columns.spacing = 6
  // Ancho fijo por columna: 338 pt del widget mediano menos los márgenes.
  const width = Math.floor((300 - 6 * (events.length - 1)) / events.length)
  events.forEach((event, index) => {
    const column = columns.addStack()
    column.layoutVertically()
    column.size = new Size(width, 0)
    // Centra cada elemento con espacios a los lados.
    const centered = (add) => {
      const line = column.addStack()
      line.addSpacer()
      add(line)
      line.addSpacer()
    }
    centered((line) => addIcon(line, icons[index], 46))
    column.addSpacer(3)
    centered((line) => addText(line, Core.raidLabel(event), Font.systemFont(10), COLORS.gold))
    centered((line) => addText(
      line, Core.shortBossNames(event), Font.semiboldSystemFont(11), "#ffffff", 2).centerAlignText())
    centered((line) => addText(
      line, `hasta ${Core.shortDay(event.end)}`, Font.systemFont(10), COLORS.muted))
  })
  widget.addSpacer()
}

function drawLockScreen(widget, data, now, family) {
  const event = data && Core.upcoming(data.events, now)[0]
  if (family === "accessoryCircular") widget.addAccessoryWidgetBackground = true
  if (!event) {
    const item = widget.addText(data ? "Sin eventos" : "Sin datos")
    item.font = Font.systemFont(12)
    item.minimumScaleFactor = 0.6
    return
  }
  const moment = capitalize(Core.momentText(event.start, now))
  if (family === "accessoryInline") {
    widget.addText(`${moment} · ${event.name}`) // iOS solo admite un texto aquí.
  } else if (family === "accessoryCircular") {
    const day = widget.addText(Core.shortDay(event.start))
    day.font = Font.systemFont(11)
    const time = widget.addText(Core.timeText(event.start))
    time.font = Font.semiboldSystemFont(15)
    for (const item of [day, time]) {
      item.centerAlignText()
      item.lineLimit = 1
      item.minimumScaleFactor = 0.6
    }
  } else {
    const title = widget.addText(moment)
    title.font = Font.boldSystemFont(13)
    title.lineLimit = 1
    const name = widget.addText(event.name)
    name.font = Font.systemFont(12)
    name.lineLimit = 2
    name.minimumScaleFactor = 0.8
  }
}

async function createWidget(parameter, family) {
  const widget = new ListWidget()
  const lockScreen = String(family).startsWith("accessory")
  if (!lockScreen) widget.backgroundColor = new Color(COLORS.background)
  widget.url = URLScheme.forRunningScript() // Al tocarlo se abre el calendario.
  const name = Core.widgetName(parameter, family)
  if (!name) {
    addMessage(widget, "Parámetro no válido. Usa: actual, proximos o incursiones.")
    return widget
  }
  if (name === "bloqueo" && !lockScreen) {
    addMessage(widget, "«bloqueo» es para la pantalla de bloqueo.")
    return widget
  }
  const data = await Core.load(scriptableIO(6), 30 * Core.MINUTE)
  const now = new Date()
  widget.refreshAfterDate = Core.nextRefresh(data ? data.events : [], now, !!data && !data.stale)
  if (lockScreen) drawLockScreen(widget, data, now, family)
  else if (!data) addMessage(widget, "Sin datos. Se reintentará en breve.")
  else if (name === "actual") await drawCurrent(widget, data, now)
  else if (name === "proximos") await drawUpcoming(widget, data, now, family)
  else await drawRaids(widget, data, now, family)
  return widget
}

const escapeHTML = (text) =>
  text.replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`)

// El margen superior deja libre la barra de estado (59 px en el iPhone 16), aunque la vista
// web no informe de su altura.
const CALENDAR_CSS = `
  * { box-sizing: border-box; margin: 0; -webkit-tap-highlight-color: transparent; }
  body { background: ${COLORS.background}; color: #fff; font: 16px -apple-system, system-ui, sans-serif;
    padding: max(68px, calc(env(safe-area-inset-top) + 8px)) 12px calc(24px + env(safe-area-inset-bottom)); max-width: 640px; margin: 0 auto; }
  [hidden] { display: none !important; }
  button { font: inherit; color: inherit; background: none; border: 0; padding: 0; }
  .notice { color: ${COLORS.gold}; font-size: 13px; text-align: center; padding: 4px 0 8px; }
  .bar { display: flex; align-items: center; }
  .bar h1 { flex: 1; font-size: 20px; text-align: center; }
  .bar button { width: 44px; height: 44px; font-size: 26px; color: ${COLORS.gold}; }
  .bar button:disabled { opacity: .25; }
  .grid { display: grid; grid-template-columns: repeat(7, 1fr); gap: 3px; }
  .grid span { text-align: center; font-size: 12px; color: ${COLORS.muted}; padding: 6px 0; }
  .day { height: 50px; border-radius: 10px; display: flex; flex-direction: column;
    align-items: center; justify-content: center; gap: 5px; }
  .other { opacity: .35; }
  .today b { color: ${COLORS.background}; background: ${COLORS.gold}; }
  .day b { font-weight: 500; min-width: 26px; line-height: 26px; border-radius: 13px; }
  .day[aria-pressed=true] { background: #2c2f42; }
  .dots { display: flex; gap: 3px; height: 6px; }
  .dots i { width: 6px; height: 6px; border-radius: 3px; }
  h2 { font-size: 17px; margin: 18px 0 8px; }
  h3 { font-size: 12px; color: ${COLORS.gold}; margin: 16px 0 8px; text-transform: uppercase; }
  .card { display: flex; align-items: center; gap: 12px; background: #1f2030; border-radius: 12px;
    padding: 10px 12px; margin-bottom: 8px; border-left: 4px solid; color: #fff; text-decoration: none; }
  .card img { width: 44px; height: 44px; object-fit: contain; flex: none; }
  .card strong { display: block; font-size: 15px; font-weight: 600; }
  .card small { display: block; font-size: 13px; color: ${COLORS.muted}; margin-top: 2px; }
  .card .cp { color: #fff; }
  .empty, footer { color: ${COLORS.muted}; font-size: 13px; padding: 8px 0; }
  footer { text-align: center; margin-top: 16px; }`

// Se ejecuta dentro de la página: solo muestra u oculta lo que ya viene calculado.
const CALENDAR_JS = `
  const all = (selector) => [...document.querySelectorAll(selector)]
  const months = all(".month"), days = all(".day")
  let index = 0
  function showMonth(next) {
    index = Math.max(0, Math.min(months.length - 1, next))
    months.forEach((month, i) => { month.hidden = i !== index })
    document.getElementById("title").textContent = months[index].dataset.title
    document.getElementById("previous").disabled = index === 0
    document.getElementById("next").disabled = index === months.length - 1
  }
  function selectDay(day) {
    days.forEach((other) => other.setAttribute("aria-pressed", String(other === day)))
    document.getElementById("day").textContent = day.dataset.title
    for (const list of ["events", "raids"]) {
      const shown = day.dataset[list] ? day.dataset[list].split(",") : []
      all("#" + list + " .card").forEach((card) => { card.hidden = !shown.includes(card.dataset.id) })
      const empty = document.querySelector("#" + list + " .empty")
      if (empty) empty.hidden = shown.length > 0
      if (list === "raids") document.getElementById("raids").hidden = !shown.length
    }
  }
  document.getElementById("previous").onclick = () => showMonth(index - 1)
  document.getElementById("next").onclick = () => showMonth(index + 1)
  days.forEach((day) => { day.onclick = () => selectDay(day) })
  showMonth(0)
  selectDay(document.querySelector(".today"))`

/** «100 %: 2115 PC · 2645 con lluvia o viento»; con varios jefes, una línea por cada uno. */
function perfectHTML(event, bosses) {
  return Core.perfectCP(event, bosses).map(({ name, normal, boosted, weather }) => {
    const boss = event.pokemon.length > 1 ? `${name}, ` : ""
    const text = `${boss}100 %: ${normal} PC · ${boosted} con ${weather.join(" o ") || "clima a favor"}`
    return `<small class="cp">${escapeHTML(text)}</small>`
  }).join("")
}

function cardHTML(event, id, title, label, extra) {
  const icon = iconURL(event)
  const tag = event.link ? "a" : "div"
  const color = COLORS[Core.kind(event)]
  return `<${tag} class="card" data-id="${id}" style="border-color:${color}"` +
    `${event.link ? ` href="${escapeHTML(event.link)}"` : ""}>` +
    (icon ? `<img src="${escapeHTML(icon)}" alt="" loading="lazy">` : "") +
    `<div><strong>${escapeHTML(title)}</strong><small style="color:${color}">${escapeHTML(label)}</small>` +
    `<small>${escapeHTML(capitalize(Core.rangeText(event)))}</small>${extra}</div></${tag}>`
}

/** Página con el calendario mensual; `data` puede ser null si no hay datos. */
function calendarHTML(data, bosses, now) {
  const events = data ? data.events : []
  const ids = (list) => list.map((event) => events.indexOf(event)).join(",")
  const dayHTML = (day, month) => {
    const list = Core.onDay(events, day)
    const colors = [...new Set(list.map((event) => COLORS[Core.kind(event)]))].slice(0, 4)
    const other = day.getMonth() !== month.getMonth()
    const classes = `day${other ? " other" : ""}${!other && Core.sameDay(day, now) ? " today" : ""}`
    const title = `${day.getDate()} de ${Core.monthText(day).split(" ")[0].toLowerCase()}`
    return `<button class="${classes}" aria-pressed="false" data-title="${title}" ` +
      `aria-label="${title}, ${list.length} ${list.length === 1 ? "evento" : "eventos"}" ` +
      `data-events="${ids(list)}" data-raids="${ids(Core.raidsOnDay(events, day))}">` +
      `<b>${day.getDate()}</b><div class="dots">` +
      `${colors.map((color) => `<i style="background:${color}"></i>`).join("")}</div></button>`
  }
  const monthsHTML = Core.months(events, now).map((month) =>
    `<div class="grid month" data-title="${Core.monthText(month)}">` +
    ["L", "M", "X", "J", "V", "S", "D"].map((name) => `<span>${name}</span>`).join("") +
    `${Core.monthGrid(month).map((day) => dayHTML(day, month)).join("")}</div>`).join("")
  const cards = (list, title, label) =>
    list.map((event) => cardHTML(event, events.indexOf(event), title(event), label(event), perfectHTML(event, bosses))).join("")
  const main = events.filter(Core.isMain)
  const raids = events.filter((event) => event.type === "raid-battles").sort(Core.byRaid)
  let notice = ""
  if (!data) notice = "Sin datos. Comprueba la conexión y vuelve a abrir el script."
  else if (data.stale) notice = `Sin conexión. Datos guardados: ${Core.momentText(data.updated, now)}`

  return `<!DOCTYPE html><html lang="es"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; img-src https://cdn.leekduck.com https://leekduck.com https://www.leekduck.com">
<title>Calendario GO</title><style>${CALENDAR_CSS}</style></head><body>
${notice ? `<p class="notice">${escapeHTML(notice)}</p>` : ""}
<div class="bar"><button id="previous" aria-label="Mes anterior">‹</button><h1 id="title"></h1>
<button id="next" aria-label="Mes siguiente">›</button></div>
${monthsHTML}
<h2 id="day"></h2>
<section id="events">${cards(main, (event) => event.name, Core.typeLabel)}<p class="empty">No hay eventos este día.</p></section>
<section id="raids"><h3>Incursiones</h3>${cards(raids, Core.bossNames, Core.raidLabel)}</section>
<footer>Datos: ScrapedDuck y Leek Duck</footer>
<script>${CALENDAR_JS}</script></body></html>`
}

async function presentCalendar() {
  const [data, bosses] = await Promise.all([
    Core.load(scriptableIO(12), 0),
    Core.loadRaids(scriptableIO(12, "calendario-go-raids.json"), 0),
  ])
  const view = new WebView()
  await view.loadHTML(calendarHTML(data, bosses, new Date()))
  // Los enlaces de los eventos se abren en Safari; el calendario no navega.
  view.shouldAllowRequest = (request) => {
    if (!Core.linkURL(request.url) || Core.imageURL(request.url)) return true
    Safari.open(request.url)
    return false
  }
  await view.present(true)
}

if (typeof config === "undefined") {
  module.exports = Core // Node: solo pruebas.
} else {
  if (config.runsInWidget) {
    Script.setWidget(await createWidget(args.widgetParameter, config.widgetFamily))
  } else {
    await presentCalendar()
  }
  Script.complete()
}
