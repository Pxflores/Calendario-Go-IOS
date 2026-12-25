// Ejecuta el script como lo haría Scriptable: contexto sin URL, fetch, setTimeout ni process,
// y dobles que fallan si se usa un miembro que la API documentada no tiene.
const vm = require("node:vm")
const fs = require("node:fs")
const path = require("node:path")

const SCRIPT = path.join(__dirname, "..", "CalendarioGO.js")
const TEXT = "textColor font textOpacity lineLimit minimumScaleFactor shadowColor shadowRadius shadowOffset url " +
  "leftAlignText centerAlignText rightAlignText"
const CONTAINER = "backgroundColor backgroundImage backgroundGradient spacing url addText addDate addImage " +
  "addSpacer addStack setPadding useDefaultPadding"
const API = {
  ListWidget: `${CONTAINER} addAccessoryWidgetBackground refreshAfterDate`,
  WidgetStack: `${CONTAINER} size cornerRadius borderWidth borderColor topAlignContent centerAlignContent ` +
    "bottomAlignContent layoutHorizontally layoutVertically",
  WidgetText: `text ${TEXT}`,
  WidgetDate: `date ${TEXT} applyTimeStyle applyDateStyle applyRelativeStyle applyOffsetStyle applyTimerStyle`,
  WidgetImage: "image resizable imageSize imageOpacity cornerRadius borderWidth borderColor " +
    "containerRelativeShape tintColor url applyFittingContentMode applyFillingContentMode",
  WidgetSpacer: "length",
  WebView: "loadHTML present shouldAllowRequest evaluateJavaScript",
  DrawContext: "size respectScreenScale opaque getImage drawImageInRect setFillColor fillRect",
  Request: "url method headers timeoutInterval response loadString loadImage",
}

/** Objeto que solo admite los miembros documentados; los métodos sin definir no hacen nada. */
function strict(type, members = {}) {
  const allowed = new Set(API[type].split(" "))
  return new Proxy({ type, ...members }, {
    get(target, key) {
      if (key in target || typeof key === "symbol" || key === "then") return target[key]
      if (!allowed.has(key)) throw new Error(`${type}.${key} no existe en Scriptable`)
      return /^(add|apply|center|left|right|top|bottom|layout|set|use|draw|fill|remove|reload)/.test(key)
        ? () => {} : undefined
    },
    set(target, key, value) {
      if (!allowed.has(key)) throw new Error(`${type}.${key} no existe en Scriptable`)
      if (value === undefined || Number.isNaN(value)) throw new Error(`${type}.${key} sin valor`)
      target[key] = value
      return true
    },
  })
}

function container(type) {
  const children = []
  const add = (child) => (children.push(child), child)
  return strict(type, {
    children,
    addText(text) {
      if (typeof text !== "string") throw new Error("addText necesita texto")
      return add(strict("WidgetText", { text }))
    },
    addDate: (date) => add(strict("WidgetDate", { date })),
    addImage: (image) => add(strict("WidgetImage", { image })),
    addSpacer: (length) => add(strict("WidgetSpacer", { length })),
    addStack: () => add(container("WidgetStack")),
  })
}

/** Todos los elementos y todos los textos de un widget, en orden. */
const nodes = (node) => [node, ...("children" in node ? node.children.flatMap(nodes) : [])]

const texts = (widget) =>
  nodes(widget).filter((node) => node.type === "WidgetText").map((node) => node.text)

const image = () => ({ size: { width: 1200, height: 630 } })

function globals({ now, files, reply, calls }) {
  class FixedDate extends Date {
    constructor(...values) { values.length ? super(...values) : super(now) }
    static now() { return now.getTime() }
  }
  const disk = {
    documentsDirectory: () => "/docs",
    cacheDirectory: () => "/cache",
    joinPath: (a, b) => `${a}/${b}`,
    fileExists: (file) => files.has(file),
    readString(file) {
      if (!files.has(file)) throw new Error("no existe")
      return files.get(file)
    },
    writeString: (file, text) => files.set(file, text),
    readImage: (file) => files.get(file),
    writeImage: (file, value) => files.set(file, value),
  }
  return {
    // Los objetos Date de Node y del contexto deben ser los mismos para compararlos.
    Date: FixedDate,
    console: { warn() {}, log() {}, error() {} },
    ListWidget: function () { return container("ListWidget") },
    WebView: function () {
      const view = strict("WebView", {
        loadHTML: async (html) => { calls.html = html },
        present: async () => { calls.view = view },
      })
      return view
    },
    DrawContext: function () { return strict("DrawContext", { getImage: image }) },
    Request: function (url) {
      const request = strict("Request", {
        url,
        async loadString() {
          calls.requests.push(url)
          const { status, text } = await reply(url)
          request.response = { statusCode: status }
          return text
        },
        async loadImage() {
          calls.images.push(url)
          if (calls.failImages) throw new Error("sin red")
          request.response = { statusCode: 200 }
          return image()
        },
      })
      return request
    },
    Color: function (hex) {
      if (!/^#[0-9a-f]{6}$/i.test(hex)) throw new Error(`Color no válido: ${hex}`)
    },
    Size: function (width, height) { Object.assign(this, { width, height }) },
    Rect: function (x, y, width, height) { Object.assign(this, { x, y, width, height }) },
    Font: { systemFont: () => ({}), semiboldSystemFont: () => ({}), boldSystemFont: () => ({}) },
    Timer: { schedule: (ms, repeats, callback) => (calls.sleeps.push(ms), setImmediate(callback)) },
    FileManager: { local: () => disk },
    URLScheme: { forRunningScript: () => "scriptable:///run/CalendarioGO" },
    Safari: { open: (url) => calls.opened.push(url) },
    Script: { setWidget: (widget) => { calls.widget = widget }, complete: () => { calls.completed = true } },
  }
}

const source = () => fs.readFileSync(SCRIPT, "utf8")

/** Ejecuta el script completo. `family` nulo equivale a abrirlo dentro de Scriptable. */
async function run({ now, reply, parameter = null, family = null, files = new Map(), failImages = false }) {
  const calls = { requests: [], images: [], sleeps: [], opened: [], failImages }
  const context = vm.createContext({
    ...globals({ now, files, reply, calls }),
    module: {},
    args: { widgetParameter: parameter },
    config: { runsInWidget: family !== null, widgetFamily: family },
  })
  await vm.runInContext(`(async () => {${source()}\n})()`, context, { filename: SCRIPT })
  return calls
}

/** Solo la lógica: sin `config`, el script la exporta. */
async function loadCore() {
  const module = {}
  const AsyncFunction = (async () => {}).constructor
  await new AsyncFunction("module", "console", source())(module, { warn() {} })
  return module.exports
}

module.exports = { run, loadCore, texts, nodes }
