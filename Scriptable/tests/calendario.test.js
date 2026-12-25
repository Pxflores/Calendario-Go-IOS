// node --test Scriptable/tests/calendario.test.js
process.env.TZ = "Europe/Madrid"
const { test, before } = require("node:test")
const assert = require("node:assert/strict")
const { run, loadCore, texts, nodes } = require("./scriptable-mock.js")

let Core
before(async () => { Core = await loadCore() })

const at = (text) => Core.parseDate(text)
const utc = (text) => new Date(text).getTime()
const ids = (events) => events.map((event) => event.id)
const row = (eventID, eventType, start, end, more = {}) => ({
  eventID, eventType, name: eventID, start, end,
  link: `https://leekduck.com/events/${eventID}/`,
  image: "https://cdn.leekduck.com/assets/img/events/a.jpg", extraData: {}, ...more,
})
const parse = (...rows) => Core.parseFeed(JSON.stringify(rows))
const bosses = (...names) => ({
  raidbattles: {
    bosses: names.map((name) => ({ name, image: "https://cdn.leekduck.com/assets/img/p.png" })),
  },
})
function inZone(zone, body) {
  process.env.TZ = zone
  try { return body() } finally { process.env.TZ = "Europe/Madrid" }
}

// --- Horas ---

test("sin desfase es hora local; con Z o desfase, instante exacto", () => {
  assert.equal(at("2026-12-24T18:00:00.000").getTime(), utc("2026-12-24T17:00:00Z"))
  assert.equal(at("2026-12-24T18:00:00.000Z").getTime(), utc("2026-12-24T18:00:00Z"))
  assert.equal(at("2026-12-24T18:00:00-08:00").getTime(), utc("2026-12-25T02:00:00Z"))
  assert.equal(at("2026-12-24T18:00:00+05:30").getTime(), utc("2026-12-24T12:30:00Z"))
  assert.equal(at("2026-12-24").getTime(), utc("2026-12-23T23:00:00Z"))
  inZone("America/Los_Angeles", () => {
    assert.equal(at("2026-12-24T18:00:00").getTime(), utc("2026-12-25T02:00:00Z"))
    assert.equal(at("2026-12-24T18:00:00Z").getTime(), utc("2026-12-24T18:00:00Z"))
  })
})

test("rechaza fechas imposibles o con otro formato", () => {
  for (const bad of [null, undefined, 5, "", "mañana", "2027-02-29T10:00:00", "2026-13-01",
    "2026-12-24T24:00:00", "2026-12-24T10:60:00", "2026-12-24 10:00:00", "2026-12-24T10:00"]) {
    assert.equal(at(bad), null, String(bad))
  }
  assert.ok(at("2028-02-29T10:00:00"))
})

test("cambio de hora: conserva la hora local y la duración real", () => {
  // Madrid adelanta el 28-03-2027 y atrasa el 31-10-2027.
  assert.equal(at("2027-03-27T18:00:00").getTime(), utc("2027-03-27T17:00:00Z"))
  assert.equal(at("2027-03-28T18:00:00").getTime(), utc("2027-03-28T16:00:00Z"))
  assert.equal(at("2027-10-31T18:00:00").getTime(), utc("2027-10-31T17:00:00Z"))
  const [event] = parse(row("noche", "event", "2027-03-28T00:00:00", "2027-03-29T00:00:00"))
  assert.equal(event.end - event.start, 23 * 3600 * 1000)
  assert.equal(Core.kind(event), "daily")
  // Las 02:30 no existen ese día: se pasa a las 03:30.
  assert.equal(at("2027-03-28T02:30:00").getTime(), utc("2027-03-28T01:30:00Z"))
})

test("cambio de hora: «hoy», «mañana» y medianoche en días de 23 y 25 horas", () => {
  assert.equal(Core.dayText(at("2027-03-29T00:30:00"), at("2027-03-28T00:30:00")), "mañana")
  assert.equal(Core.dayText(at("2027-10-31T23:30:00"), at("2027-10-31T00:30:00")), "hoy")
  assert.equal(Core.dayText(at("2027-11-01T00:30:00"), at("2027-10-31T00:30:00")), "mañana")
  assert.equal(Core.nextRefresh([], at("2027-03-27T23:00:00"), true).getTime(),
    at("2027-03-28T00:00:00").getTime())
  assert.equal(Core.nextRefresh([], at("2027-10-31T22:00:00"), true).getTime(),
    at("2027-11-01T00:00:00").getTime())
})

test("textos de fecha en español", () => {
  const now = at("2026-12-25T18:30:00")
  assert.equal(Core.momentText(at("2026-12-25T23:59:00"), now), "hoy, 23:59")
  assert.equal(Core.momentText(at("2026-12-26T00:00:00"), now), "mañana, 0:00")
  assert.equal(Core.momentText(at("2027-01-09T14:05:00"), now), "sáb 9 ene, 14:05")
  assert.equal(Core.dayText(at("2027-12-26T14:00:00"), now), "dom 26 dic 2027")
})

// --- Datos ---

test("las filas inválidas no estropean el resto", () => {
  const start = "2026-12-26T11:00:00.000", end = "2026-12-26T17:00:00.000"
  const events = parse(
    null, 7, "x", [], {}, { roto: 1 },
    row("nulo", "raid-hour", null, null),
    row("al-reves", "event", end, start),
    row("sin-duracion", "event", start, start),
    row("liga", "go-battle-league", start, end),
    row("investigacion", "timed-research", start, end),
    row("prototipo", "constructor", start, end),
    row("provisional", "event", start, end, { name: "Unannounced event" }),
    row("vacio", "event", start, end, { name: "  " }),
    row("combates", "max-battles", start, end),
    row("dia-max", "max-battles", start, end, { name: "Gigantamax Max Battle Day" }),
    row("ok", "event", start, end, { extraData: { raidbattles: { bosses: "mal" }, spotlight: 3 }, link: 9 }),
    row("ok", "event", start, end, { name: "Repetido" }))
  assert.deepEqual(ids(events), ["dia-max", "ok"])
  assert.equal(events[1].name, "ok")
  assert.equal(events[1].link, null)
})

test("sin ningún evento válido es un error", () => {
  for (const bad of ["[]", "{}", "null", "<html>", ""]) assert.throws(() => Core.parseFeed(bad), bad)
})

test("presenciales solo con hora exacta; los globales, en hora local", () => {
  const local = ["2027-02-19T10:00:00.000", "2027-02-21T18:00:00.000"]
  const exact = ["2027-02-19T17:00:00.000Z", "2027-02-22T01:00:00.000Z"]
  const tour = (id, name, times) => row(id, "pokemon-go-tour", ...times, { name })
  const events = parse(
    tour("dudoso", "Pokémon GO Tour: Alola - Madrid 2027", local),
    tour("medio", "Pokémon GO Tour: Alola - Madrid 2027", [exact[0], local[1]]),
    tour("la", "Pokémon GO Tour: Alola - Los Angeles 2027", exact),
    tour("global", "Pokémon GO Tour: Alola - Global 2027", local),
    row("safari", "safari-zone", ...exact, { name: "Safari Zone" }))
  assert.deepEqual(ids(events), ["global", "la", "safari"])
  assert.deepEqual(events.map((event) => event.city), [null, "Los Angeles", "Presencial"])
  assert.deepEqual(events.map(Core.kind), ["big", "onsite", "onsite"])
  assert.equal(Core.typeLabel(events[1]), "GO Tour · Los Angeles")
})

test("solo dominios permitidos y siempre HTTPS", () => {
  assert.equal(Core.imageURL("http://cdn.leekduck.com/assets/img/a.png"),
    "https://cdn.leekduck.com/assets/img/a.png")
  assert.equal(Core.linkURL("https://leekduck.com/events/x/"), "https://leekduck.com/events/x/")
  for (const bad of ["https://example.com/assets/img/a.png", "https://cdn.leekduck.com/otra/a.png",
    "https://cdn.leekduck.com/assets/img/../../otra.png",
    "https://cdn.leekduck.com.example.com/assets/img/a.png",
    "https://example.com@cdn.leekduck.com/assets/img/a.png",
    "https://cdn.leekduck.com:8443/assets/img/a.png", "https://cdn.leekduck.com@example.com/assets/img/a.png",
    "javascript:alert(1)", "file:///assets/img/a.png", null, 3]) {
    assert.equal(Core.imageURL(bad), null, String(bad))
  }
  assert.equal(Core.linkURL("https://cdn.leekduck.com/x"), null)
})

// --- Consultas ---

test("un final a medianoche pertenece al día anterior", () => {
  const kinds = parse(
    row("a", "event", "2026-12-26T11:00:00", "2026-12-27T00:00:00"),
    row("b", "event", "2026-12-26T11:00:00", "2026-12-27T01:00:00"),
    row("c", "event", "2026-12-26T18:00:00", "2026-12-26T19:30:00"),
    row("d", "raid-battles", "2026-12-26T19:00:00", "2026-12-26T20:00:00")).map(Core.kind)
  assert.deepEqual(kinds, ["daily", "weekly", "hour", "rotation"])
})

test("activos, próximos y límites exactos", () => {
  const events = parse(
    row("largo", "event", "2026-12-20T10:00:00", "2026-12-31T20:00:00"),
    row("hora", "raid-hour", "2026-12-25T18:00:00", "2026-12-25T19:00:00"),
    row("luego", "event", "2026-12-26T10:00:00", "2026-12-26T12:00:00"),
    row("temporada", "season", "2026-12-01T10:00:00", "2027-03-01T10:00:00"),
    row("jefe", "raid-battles", "2026-12-23T06:00:00", "2026-12-29T22:00:00"))
  const now = at("2026-12-25T18:30:00")
  assert.deepEqual(ids(Core.current(events, now)), ["hora", "largo"])
  assert.deepEqual(ids(Core.current(events, at("2026-12-25T18:00:00"))), ["hora", "largo"])
  assert.deepEqual(ids(Core.current(events, at("2026-12-25T19:00:00"))), ["largo"])
  assert.deepEqual(ids(Core.upcoming(events, now)), ["luego"])
  assert.deepEqual(ids(Core.upcoming(events, at("2026-12-26T10:00:00"))), [])
  assert.deepEqual(ids(Core.raids(events, now)), ["jefe"])
})

test("incursiones: legendario, mega y oscuro, sin pases ni siguientes", () => {
  const now = ["2026-12-23T06:00:00", "2026-12-29T22:00:00"]
  const raid = (id, name, times, extraData = {}) => row(id, "raid-battles", ...times, { name, extraData })
  const events = parse(
    raid("s", "Shadow Dialga in Shadow Raids", now),
    raid("m", "Mega Glalie in Mega Raids", now, bosses("Mega Glalie")),
    raid("l", "Lugia in 5-star Raid Battles", now, bosses("Lugia", "Ho-Oh")),
    raid("x", "Reshiram in 5-star Raid Battles", ["2027-01-27T06:00:00", "2027-02-02T22:00:00"]),
    row("p", "go-pass", ...now))
  const active = Core.raids(events, at("2026-12-25T12:00:00"))
  assert.deepEqual(active.map(Core.raidLabel), ["Legendario", "Mega", "Oscuro"])
  assert.deepEqual(active.map(Core.bossNames),
    ["Lugia, Ho-Oh", "Mega Glalie", "Shadow Dialga in Shadow Raids"])
})

test("varios jefes: nombres cortos en los widgets; uno solo conserva su forma", () => {
  const times = ["2026-12-30T06:00:00", "2027-01-05T22:00:00"]
  const [several, single] = parse(
    row("a", "raid-battles", ...times, { extraData: bosses("Tornadus (Therian)", "Landorus (Therian)") }),
    row("b", "raid-battles", ...times, { extraData: bosses("Giratina (Origin)") }))
  assert.equal(Core.shortBossNames(several), "Tornadus, Landorus")
  assert.equal(Core.bossNames(several), "Tornadus (Therian), Landorus (Therian)")
  assert.equal(Core.shortBossNames(single), "Giratina (Origin)")
})

test("próximo refresco: el primer cambio, la medianoche o el plazo", () => {
  const events = parse(row("hora", "raid-hour", "2026-12-25T18:00:00", "2026-12-25T19:00:00"))
  const next = (now, fresh) => Core.nextRefresh(events, at(now), fresh).getTime()
  assert.equal(next("2026-12-25T17:00:00", true), at("2026-12-25T18:00:00").getTime())
  assert.equal(next("2026-12-25T18:00:00", true), at("2026-12-25T19:00:00").getTime())
  assert.equal(next("2026-12-25T08:00:00", true), at("2026-12-25T12:00:00").getTime())
  assert.equal(next("2026-12-25T08:00:00", false), at("2026-12-25T08:30:00").getTime())
  assert.equal(next("2026-12-25T22:00:00", true), at("2026-12-26T00:00:00").getTime())
})

test("parámetro del widget", () => {
  assert.equal(Core.widgetName(" Próximos ", "medium"), "proximos")
  assert.equal(Core.widgetName(null, "small"), "actual")
  assert.equal(Core.widgetName("otro", "small"), null)
  assert.equal(Core.widgetName("actual", "accessoryInline"), "bloqueo")
})

// --- Descarga ---

const good = JSON.stringify([row("ok", "event", "2026-12-26T11:00:00.000", "2026-12-26T17:00:00.000")])

function fakeIO(replies, state = {}) {
  return Object.assign(state, {
    calls: 0, sleeps: [], time: state.time || at("2026-12-25T12:00:00"),
    now() { return this.time },
    sleep(ms) { this.sleeps.push(ms) },
    read() { if (this.saved === undefined) throw new Error("no existe"); return this.saved },
    write(text) { this.saved = text },
    async request(url) {
      assert.equal(url, Core.SOURCE)
      this.calls++
      const reply = replies.shift()
      if (reply instanceof Error) throw reply
      return { status: reply[0], text: reply[1] }
    },
  })
}

test("reintenta cortes de red, 429 y 5xx, y guarda el resultado", async () => {
  const io = fakeIO([new Error("cortada"), [503, ""], [200, good]])
  const data = await Core.load(io, 0)
  assert.deepEqual([ids(data.events), data.stale, io.calls, io.sleeps], [["ok"], false, 3, [800, 2000]])
  assert.ok(io.saved)
  const gone = fakeIO([[429, ""], new Error("a"), new Error("b"), [200, good]])
  assert.equal(await Core.load(gone, 0), null)
  assert.equal(gone.calls, 3)
})

test("si falla la descarga usa lo guardado y no lo sustituye", async () => {
  const io = fakeIO([[200, good]])
  await Core.load(io, 0)
  const saved = io.saved
  // 404, vacío, HTML y tamaño excesivo no se reintentan.
  for (const reply of [[404, ""], [200, "[]"], [200, "<html>"], [200, "x".repeat(5000001)]]) {
    const later = fakeIO([reply], { saved, time: at("2026-12-25T14:00:00") })
    const data = await Core.load(later, 0)
    assert.deepEqual([ids(data.events), data.stale, later.calls], [["ok"], true, 1])
    assert.equal(data.updated.getTime(), at("2026-12-25T12:00:00").getTime())
    assert.equal(later.saved, saved)
  }
})

test("no descarga si lo guardado es reciente; ignora copias dañadas o del futuro", async () => {
  const io = fakeIO([[200, good]])
  await Core.load(io, 0)
  const again = async (time, saved = io.saved) => {
    const next = fakeIO([[200, good]], { saved, time: at(time) })
    await Core.load(next, 30 * Core.MINUTE)
    return next.calls
  }
  assert.equal(await again("2026-12-25T12:29:00"), 0)
  assert.equal(await again("2026-12-25T12:30:00"), 1)
  assert.equal(await again("2026-12-25T11:00:00"), 1)
  assert.equal(await again("2026-12-25T12:01:00", "{\"saved\":17"), 1)
  assert.equal(await again("2026-12-25T12:01:00", "{\"saved\":1,\"body\":\"[]\"}"), 1)
})

test("lo guardado se reinterpreta al cambiar de zona horaria", async () => {
  const io = fakeIO([[200, good]])
  await Core.load(io, 0)
  process.env.TZ = "Asia/Tokyo"
  try {
    const next = fakeIO([], { saved: io.saved, time: io.time })
    const data = await Core.load(next, 30 * Core.MINUTE)
    assert.equal(data.events[0].start.getTime(), utc("2026-12-26T02:00:00Z"))
  } finally { process.env.TZ = "Europe/Madrid" }
})

test("si no se puede guardar, muestra igualmente los datos", async () => {
  const io = fakeIO([[200, good]])
  io.write = () => { throw new Error("sin espacio") }
  assert.equal((await Core.load(io, 0)).stale, false)
})

// --- Script completo con la API de Scriptable simulada ---

const raidTimes = ["2026-12-23T06:00:00.000", "2026-12-29T22:00:00.000"]
const feed = JSON.stringify([
  row("Winter Holiday", "event", "2026-12-22T10:00:00.000", "2026-12-28T20:00:00.000",
    { link: "https://leekduck.com/events/winter-holiday/" }),
  row("Hatch Day", "event", "2026-12-26T11:00:00.000", "2026-12-26T17:00:00.000"),
  ...[1, 2, 3, 4, 5, 6].map((n) =>
    row(`Evento ${n}`, "raid-hour", `2027-01-0${n}T18:00:00.000`, `2027-01-0${n}T19:00:00.000`)),
  row("Lugia in 5-star Raid Battles", "raid-battles", ...raidTimes, { extraData: bosses("Lugia") }),
  row("Mega Glalie in Mega Raids", "raid-battles", ...raidTimes, { extraData: bosses("Mega Glalie") }),
  row("Dialga in Shadow Raids", "raid-battles", ...raidTimes, { extraData: bosses("Shadow Dialga") }),
])
const online = async () => ({ status: 200, text: feed })
const offline = async () => { throw new Error("sin red") }
const show = (options) => run({ now: at("2026-12-25T18:30:00"), reply: online, ...options })

test("widget actual", async () => {
  for (const family of ["small", "medium"]) {
    const { widget, completed } = await show({ parameter: "actual", family })
    assert.deepEqual(texts(widget), ["AHORA", "Winter Holiday", "Termina en", "Lun 28 dic, 20:00"])
    const date = nodes(widget).find((node) => node.type === "WidgetDate")
    assert.equal(date.date.getTime(), at("2026-12-28T20:00:00").getTime())
    assert.ok(widget.backgroundImage)
    assert.equal(widget.refreshAfterDate.getTime(), at("2026-12-25T22:30:00").getTime())
    assert.ok(completed)
  }
  const before = await show({ now: at("2026-12-22T09:00:00"), family: "small" })
  assert.deepEqual(texts(before.widget), ["SIGUIENTE", "Winter Holiday", "Empieza en", "Hoy, 10:00"])
})

test("widget proximos", async () => {
  const count = { small: 2, medium: 2, large: 6 }
  for (const family of Object.keys(count)) {
    const { widget } = await show({ parameter: "Próximos", family })
    const shown = texts(widget)
    assert.equal(shown.length, 1 + 2 * count[family])
    assert.equal(shown[1], "Hatch Day")
    assert.equal(shown[2], family === "small" ? "Mañana, 11:00" : "Mañana, 11:00 · Día de eclosión")
  }
})

test("widget incursiones", async () => {
  const small = await show({ parameter: "incursiones", family: "small" })
  assert.deepEqual(texts(small.widget), ["INCURSIONES", "Lugia", "Legendario · 29 dic",
    "Mega Glalie", "Mega · 29 dic", "Shadow Dialga", "Oscuro · 29 dic"])
  const medium = await show({ parameter: "incursiones", family: "medium" })
  assert.deepEqual(texts(medium.widget).slice(0, 4), ["INCURSIONES", "Legendario", "Lugia", "hasta 29 dic"])
})

test("widget bloqueo en los tres tamaños", async () => {
  const lock = async (family) => (await show({ parameter: "bloqueo", family })).widget
  assert.deepEqual(texts(await lock("accessoryRectangular")), ["Mañana, 11:00", "Hatch Day"])
  assert.deepEqual(texts(await lock("accessoryInline")), ["Mañana, 11:00 · Hatch Day"])
  const circular = await lock("accessoryCircular")
  assert.deepEqual(texts(circular), ["26 dic", "11:00"])
  assert.equal(circular.addAccessoryWidgetBackground, true)
})

test("sin red: datos guardados con aviso, o mensaje si no hay nada", async () => {
  const files = new Map()
  await show({ family: "small", files })
  const later = { now: at("2026-12-25T20:00:00"), reply: offline, files, failImages: true }
  const saved = await show({ ...later, parameter: "proximos", family: "medium" })
  assert.deepEqual(texts(saved.widget).slice(0, 3), ["PRÓXIMOS", "sin red", "Hatch Day"])
  assert.equal(saved.requests.length, 3)
  assert.equal(saved.widget.refreshAfterDate.getTime(), at("2026-12-25T20:30:00").getTime())
  assert.match((await show(later)).html, />Sin conexión\. Datos guardados: hoy, 18:30</)
  for (const [family, text] of [["small", "Sin datos. Se reintentará en breve."],
    ["accessoryInline", "Sin datos"], ["accessoryCircular", "Sin datos"]]) {
    assert.deepEqual(texts((await show({ reply: offline, family })).widget), [text])
  }
  assert.match((await show({ reply: offline })).html, />Sin datos\. Comprueba/)
})

test("datos válidos sin eventos vigentes", async () => {
  const now = at("2030-01-01T12:00:00")
  for (const [parameter, family, text] of [["actual", "small", "No hay eventos."],
    ["proximos", "large", "No hay próximos eventos."],
    ["incursiones", "medium", "No hay incursiones publicadas."],
    ["bloqueo", "accessoryRectangular", "Sin eventos"]]) {
    assert.deepEqual(texts((await show({ now, parameter, family })).widget), [text])
  }
})

test("parámetro desconocido o tamaño equivocado: lo explica sin descargar", async () => {
  for (const parameter of ["otro", "bloqueo"]) {
    const { widget, requests } = await show({ parameter, family: "small" })
    assert.equal(requests.length, 0)
    assert.equal(texts(widget).length, 1)
  }
})

test("las imágenes se guardan y no se vuelven a descargar", async () => {
  const files = new Map()
  assert.equal((await show({ family: "small", files })).images.length, 1)
  assert.equal((await show({ family: "small", files })).images.length, 0)
})

/** Atributos del botón de un día del mes indicado (0 = el actual). */
function dayButton(html, month, title) {
  const buttons = html.split('<div class="grid month"')[month + 1].match(/<button class="day[^>]*>/g)
  const button = buttons.find((text) => text.includes(`data-title="${title}"`))
  const list = (name) => new RegExp(`data-${name}="([^"]*)"`).exec(button)[1].split(",").filter(Boolean)
  const name = (id) => new RegExp(`data-id="${id}"[^]*?<strong>(.*?)</strong>`).exec(html)[1]
  return { button, events: list("events").map(name), raids: list("raids").map(name) }
}

test("calendario dentro de Scriptable", async () => {
  const { html, view, opened, completed } = await show({})
  assert.deepEqual([...html.matchAll(/class="grid month" data-title="(.*?)"/g)].map((m) => m[1]),
    ["Diciembre 2026", "Enero 2027"])
  const today = dayButton(html, 0, "25 de diciembre")
  assert.match(today.button, /class="day today"/)
  assert.equal(html.match(/class="day today"/g).length, 1)
  assert.deepEqual(today.events, ["Winter Holiday"])
  assert.deepEqual(today.raids, ["Lugia", "Mega Glalie", "Shadow Dialga"])
  assert.deepEqual(dayButton(html, 0, "26 de diciembre").events, ["Winter Holiday", "Hatch Day"])
  assert.deepEqual(dayButton(html, 0, "21 de diciembre").events, [])
  assert.deepEqual(dayButton(html, 1, "3 de enero").events, ["Evento 3"])
  assert.match(html, /<small>Sáb 26 dic, 11:00 – 17:00<\/small>/)
  assert.match(html, /<small>Mar 22 dic, 10:00 – lun 28 dic, 20:00<\/small>/)
  // El mes y las flechas no pueden quedar bajo la barra de estado.
  assert.match(html, /padding: max\(68px, calc\(env\(safe-area-inset-top\) \+ 8px\)\)/)
  // Los enlaces van a Safari; las imágenes y la propia página se cargan.
  assert.equal(view.shouldAllowRequest({ url: "https://leekduck.com/events/x/" }), false)
  assert.deepEqual(opened, ["https://leekduck.com/events/x/"])
  assert.equal(view.shouldAllowRequest({ url: "about:blank" }), true)
  assert.equal(view.shouldAllowRequest({ url: "https://cdn.leekduck.com/assets/img/a.png" }), true)
  assert.equal(view.shouldAllowRequest({ url: "https://leekduck.com/assets/img/a.png" }), true)
  assert.ok(completed)
})

test("el calendario escapa los textos de la fuente", async () => {
  const text = JSON.stringify([row("x", "event", "2026-12-25T10:00:00", "2026-12-25T20:00:00",
    { name: "<script>alert(1)</script> & \"Co\"", link: "https://leekduck.com/\"onclick=\"x" })])
  const { html } = await show({ reply: async () => ({ status: 200, text }) })
  assert.equal(html.match(/<script>/g).length, 1)
  assert.ok(!html.includes('"onclick='))
  assert.ok(html.includes("&#60;script&#62;alert(1)&#60;/script&#62; &#38; &#34;Co&#34;"))
})

test("cuadrícula mensual de lunes a domingo, también con cambio de hora", () => {
  for (const month of ["2026-12-15", "2027-02-10", "2027-03-28", "2027-10-31"]) {
    const days = Core.monthGrid(at(month))
    assert.equal(days.length % 7, 0)
    assert.equal(days[0].getDay(), 1)
    assert.ok(days.every((day) => day.getHours() === 0))
    assert.equal(new Set(days.map((day) => day.toDateString())).size, days.length)
  }
  const december = Core.monthGrid(at("2026-12-15"))
  assert.equal(december[0].getTime(), at("2026-11-30").getTime())
  assert.equal(december[december.length - 1].getTime(), at("2027-01-03").getTime())
})

test("un evento que acaba a medianoche no ocupa el día siguiente", () => {
  const events = parse(row("a", "event", "2026-12-26T11:00:00", "2026-12-27T00:00:00"))
  assert.equal(Core.onDay(events, at("2026-12-26")).length, 1)
  assert.equal(Core.onDay(events, at("2026-12-27")).length, 0)
})

test("meses: al menos el actual y como máximo doce", () => {
  assert.equal(Core.months([], at("2026-12-25")).length, 1)
  assert.equal(Core.months(parse(row("a", "event", "2026-12-30", "2027-01-01")), at("2026-12-25")).length, 1)
  assert.equal(Core.months(parse(row("a", "event", "2029-01-01", "2029-01-02")), at("2026-12-25")).length, 12)
})

// --- PC del 100 % ---

const raidBoss = (name, tier, icon, normal, boosted, weather = ["rainy", "windy"]) => ({
  name, tier, image: `https://cdn.leekduck.com/assets/img/pokemon_icons/${icon}`,
  combatPower: { normal: { min: 1, max: normal }, boosted: { min: 1, max: boosted } },
  boostedWeather: weather.map((item) => ({ name: item })),
})
const raidEvent = (name, ...pokemon) => parse(row("r", "raid-battles", ...raidTimes, {
  name, extraData: { raidbattles: { bosses: pokemon.map(([mon, icon]) =>
    ({ name: mon, image: `https://cdn.leekduck.com/assets/img/pokemon_icons/${icon}` })) } },
}))[0]
const lugia = ["Lugia", "pokemon_icon_249_00.png"]

test("PC del 100 %: empareja por Pokédex, tipo de incursión y forma", () => {
  const bosses = Core.parseRaids(JSON.stringify([
    raidBoss("Lugia", "5-Star Raids", "pm249.icon.png", 2115, 2645),
    raidBoss("Shadow Lugia", "5-Star Raids", "pm249.icon.png", 2116, 2646),
    raidBoss("Mega Glalie", "Mega Raids", "pm362.fMEGA.icon.png", 1203, 1504),
    raidBoss("Glalie", "3-Star Raids", "pm362.icon.png", 1204, 1505),
    raidBoss("Tornadus (Therian Forme)", "5-Star Raids", "pm641.fTHERIAN.icon.png", 1837, 2296),
    raidBoss("Thundurus", "5-Star Raids", "pm642.icon.png", 1911, 2389),
  ]))
  const cp = (name, ...pokemon) =>
    Core.perfectCP(raidEvent(name, ...pokemon), bosses).map((item) => [item.normal, item.boosted])
  assert.deepEqual(cp("Lugia in 5-star Raid Battles", lugia), [[2115, 2645]])
  assert.deepEqual(cp("Shadow Lugia in Shadow Raids", lugia), [[2116, 2646]])
  assert.deepEqual(cp("Lugia in Mega Raids", lugia), [])
  assert.deepEqual(cp("Mega Glalie in Mega Raids", ["Mega Glalie", "pm362.fMEGA.icon.png"]), [[1203, 1504]])
  // Therian coincide; Incarnate no se confunde con Therian ni al revés.
  assert.deepEqual(cp("X in 5-star Raid Battles", ["Tornadus (Therian)", "pokemon_icon_641_12.png"],
    ["Thundurus (Therian)", "pokemon_icon_642_12.png"]), [[1837, 2296]])
  assert.deepEqual(cp("X in 5-star Raid Battles", ["Tornadus", "pokemon_icon_641_11.png"]), [])
  assert.deepEqual(cp("X in 5-star Raid Battles", ["Reshiram", "pokemon_icon_643_00.png"]), [])
})

test("PC del 100 %: en caso de duda o datos inválidos no muestra nada", () => {
  const good = raidBoss("Lugia", "5-Star Raids", "pm249.icon.png", 2115, 2645, ["windy", "otro"])
  const event = raidEvent("Lugia in 5-star Raid Battles", lugia)
  const twice = [good, raidBoss("Lugia", "5-Star Raids", "pm249.icon.png", 2000, 2500)]
  assert.deepEqual(Core.perfectCP(event, Core.parseRaids(JSON.stringify(twice))), [])
  const bosses = Core.parseRaids(JSON.stringify([null, {}, { ...good, combatPower: null },
    { ...good, combatPower: { normal: { max: "9" }, boosted: { max: 10 } } },
    { ...good, image: "https://example.com/pm249.icon.png" }, good]))
  assert.equal(bosses.length, 1)
  assert.deepEqual(bosses[0].weather, ["viento"])
  for (const bad of ["[]", "{}", "<html>"]) assert.throws(() => Core.parseRaids(bad))
})

test("el calendario muestra los PC y los conserva sin red", async () => {
  const text = JSON.stringify([row("Lugia in 5-star Raid Battles", "raid-battles", ...raidTimes, {
    extraData: { raidbattles: { bosses: [{ name: "Lugia",
      image: "https://cdn.leekduck.com/assets/img/pokemon_icons/pokemon_icon_249_00.png" }] } } })])
  const raidsText = JSON.stringify([raidBoss("Lugia", "5-Star Raids", "pm249.icon.png", 2115, 2645)])
  const files = new Map()
  const line = "100 %: 2115 PC · 2645 con lluvia o viento"
  const reply = async (url) => ({ status: 200, text: url === Core.RAIDS_SOURCE ? raidsText : text })
  assert.ok((await show({ reply, files })).html.includes(line))
  assert.ok((await show({ reply: offline, files })).html.includes(line))
  // Si solo fallan los PC, el calendario sale igual y sin aviso.
  const partial = await show({ reply: async (url) =>
    (url === Core.RAIDS_SOURCE ? { status: 404, text: "" } : { status: 200, text }) })
  assert.ok(partial.html.includes("<strong>Lugia</strong>"))
  assert.ok(!partial.html.includes("100 %") && !partial.html.includes("Sin conexión"))
})
