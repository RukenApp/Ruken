import { countsIn } from "../counts.ts";
import type { LanguagesWords } from "./shape.ts";

// The words of the page where makers add languages for their own game (slice 4b), and of the check on one by a person at Ruken.
// A language is always named as it calls itself: Français.
const counts = countsIn("es");
const lines = (n: number) => counts(n, { one: "# línea", other: "# líneas" });
const missing = (n: number) => counts(n, { one: "# línea nueva aún no está", other: "# líneas nuevas aún no están" });

export const words = {
  locale: "es",
  title: "Idiomas",
  lede: "Agrega un idioma para escribir tu página con tus propias palabras.",
  add: "Agregar un idioma",
  english: { name: "Inglés", line: "Tu texto · la página y la tienda", pill: "Original" },
  foot: {
    ai: "Las traducciones de la IA solo aparecen después de que las revises. Cada cambio se revisa como cualquier otro.",
    own: "Los jugadores ven un idioma cuando lo hayamos revisado. Cada cambio se revisa como cualquier otro.",
  },
  tile: (on: number, all: number) => (all === 1 ? "Tu página en más idiomas" : `Página en ${on} de ${all} idiomas`),
  failed: "Tus idiomas no cargaron",
  connection: "Revisa tu Wi-Fi o tus datos e inténtalo de nuevo.",
  gameOff: "Tu juego está fuera de Ruken, así que nadie puede revisar esto. Primero vuelve a poner el juego.",
  state: { draft: "Sin terminar", waiting: "Esperando revisión", sent_back: "Devuelto", live: "En la página" },
  row: {
    done: "Todo listo · revisado por ti",
    translating: "Nuestra IA está traduciendo tu página…",
    look: "Revisarlo",
    write: "Escribirlo",
    ai: (n: number) => `Traducido por IA · ${lines(n)} por revisar`,
    blank: (n: number) => `${lines(n)} por escribir`,
    aiFailed: (n: number) => `Nuestra IA no terminó · ${lines(n)} por escribir`,
    fresh: (n: number) => `${missing(n)} en este idioma`,
    seen: "Ya lo revisaste todo",
    send: "Ya lo revisaste todo · envíalo a revisión",
    back: "Lee el motivo y envíalo otra vez",
  },
  card: {
    find: "Buscar un idioma",
    none: "No hay ningún idioma con ese nombre. Prueba con otro.",
    line: {
      ai: "Nuestra IA traduce tu página. Tú la revisas antes de que los jugadores la vean.",
      own: "Tú escribes cada línea. La revisamos antes de que los jugadores la vean.",
    },
    yes: (name: string) => `Agregar ${name}`,
    pick: "Agregar un idioma",
    busy: "Agregando",
  },
  look: {
    title: { ai: (name: string) => `Revisa ${name}`, own: (name: string) => `Escribe ${name}` },
    ai: (done: number, all: number) =>
      `Esto lo escribió nuestra IA. Corrige lo que suene mal. ${done} de ${all} revisadas.`,
    own: (done: number, all: number) =>
      `Di cada línea como la dirían los jugadores de tu juego. ${done} de ${all} listas.`,
    live: (all: number) =>
      `En tu página. ${counts(all, { one: "Revisaste # línea.", other: "Revisaste las # líneas." })}`,
    liveNew: (n: number) =>
      `En tu página. ${missing(n)} en este idioma, así que los jugadores ${n === 1 ? "la" : "las"} leen en inglés.`,
    waiting: "Esperando revisión. Te avisaremos en la bandeja del estudio cuando esté revisado.",
    right: "Se ve bien",
    change: "Cambiarla",
    write: "Escribirla",
    wrote: "Escrita por ti",
    nothing: "Aún nada",
    save: "Guardar",
    cancel: "Cancelar",
    saving: "Guardando",
    says: (name: string, line: string) => `${name}: ${line}`,
    left: (n: number) => counts(n, { one: "Falta # línea por revisar", other: "Faltan # líneas por revisar" }),
    leftOwn: (n: number) => counts(n, { one: "Falta # línea por escribir", other: "Faltan # líneas por escribir" }),
    send: "Enviar a revisión",
    sending: "Enviando",
    sent: (name: string) => `Enviado. Los jugadores verán ${name} cuando lo hayamos revisado.`,
    asked: "Espera el visto bueno de un Titular. Todavía puedes cambiarlo.",
    again: "Pedir el resto a nuestra IA",
    aiFailed: "Nuestra IA no terminó. Escribe las líneas que faltan o pídeselas otra vez.",
    why: "Por qué lo devolvimos",
  },
  off: {
    ask: (name: string) => `¿Quitar ${name} de tu página?`,
    button: (name: string) => `Quitar ${name} de tu página`,
    line: (name: string) =>
      `Los jugadores que usan ${name} verán tu página en inglés. Lo que escribiste se queda aquí, así que puedes agregarlo otra vez cuando quieras.`,
    yes: "Quitarlo",
    keep: "Conservarlo",
    busy: "Quitándolo",
    done: (name: string) => `${name} ya no está en tu página`,
  },
  remove: {
    button: "Eliminar este idioma",
    change: "Eliminar tu cambio",
    line: "No podrás recuperar lo que escribiste.",
    keep: "Conservarlo",
  },
  wrong: {
    missing: "Tu juego aún no está en ese idioma.",
    pick: "Elige un idioma de la lista.",
    twice: (name: string) => `Tu juego ya tiene ${name}.`,
    nothing: "Tu juego aún no tiene texto que traducir. Primero di de qué trata.",
    words: "Escríbelo con letras normales.",
    empty: "Primero escribe esta línea.",
    long: (most: number) => `Usa ${most} letras como máximo.`,
    changed: "Esto cambió mientras estabas aquí. Vuelve a cargar la página.",
    nothingToSend: "No hay ningún cambio que enviar. Primero cambia algo.",
    left: (n: number) => counts(n, { one: "Falta # línea por revisar.", other: "Faltan # líneas por revisar." }),
    notSent: "Primero envía tu juego a revisión.",
    often: "Nuestra IA ya tradujo mucho para este juego hoy. Escribe las líneas tú o inténtalo de nuevo mañana.",
    noAi: "Nuestra IA aún no traduce. Escribe las líneas tú.",
    notOn: "Ese idioma no está en tu página.",
    onlyTakeOff: "No hay ningún cambio que eliminar. En su lugar, quita el idioma de tu página.",
    failed: "No funcionó. Inténtalo de nuevo.",
    gameOff: "Tu juego está fuera de Ruken. Primero vuelve a ponerlo.",
  },
  // The check by a person at Ruken.
  check: {
    english: "Inglés",
    now: "Los jugadores leen ahora",
    ask: (name: string) => `Lee cada línea junto a su versión en inglés. ¿Dice lo mismo en ${name}, sin nada ofensivo?`,
    count: (n: number) => counts(n, { one: "# línea por revisar", other: "# líneas por revisar" }),
  },
} satisfies LanguagesWords;
