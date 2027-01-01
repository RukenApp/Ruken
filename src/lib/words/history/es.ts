import { countsIn } from "../counts.ts";
import { agoIn } from "../relative-time.ts";
import type { HistoryWords } from "./shape.ts";

const counts = countsIn("es");
const quoted = (name: string) => `“${name}”`;

// The page writes "<who> <did>" for someone else and for "Tú" alike, and a Spanish verb would differ. So what was done has no verb of its
// own: "Tú · cambio en el nombre de Moss Runner". `yourOwn`, `their` and `nobodys` say "cambio" and `change` says where: "tu cambio" + "en la descripción".
export const words = {
  locale: "es",
  ago: agoIn("es", "hace un momento"),
  /** The studio's own page, with its rooms beside Your games. */
  rooms: {
    back: "Tus juegos",
    studio: (people: number, games: number) =>
      `Tu estudio · ${people === 1 ? "solo tú" : counts(people, { other: "# personas" })} · ${counts(games, { one: "# juego", other: "# juegos" })}`,
    tile: "Tu estudio",
    tileLine: "equipo, asistentes e historial",
    tileOwner: "nombre, equipo, asistentes e historial",
    tileOwn: "Nombre, asistentes de IA, claves e historial",
    team: "Equipo",
    start: "Solo tú · crea un estudio con un equipo",
    asked: (names: string, n: number) =>
      n ? `${names} · ${counts(n, { one: "# invitación pendiente", other: "# invitaciones pendientes" })}` : names,
    page: "Nombre, dirección y página",
    helpers: "Asistentes de IA y claves",
    keys: (n: number) => (n === 0 ? "Aún no hay claves" : counts(n, { one: "# clave", other: "# claves" })),
    github: "versiones desde GitHub",
    history: "Historial",
    historyLine: "Qué cambió y quién lo hizo",
  },
  page: {
    title: "Historial",
    lede: "Todo lo que alguien cambió en tus juegos, empezando por lo más nuevo. Un Titular puede deshacer casi todo.",
    ledeOwn: "Lo que cambió en tus juegos, empezando por lo más nuevo. Puedes deshacer casi todo.",
    kept: "Guardamos cada cambio durante un año. Los idiomas y las versiones que eligen los jugadores aún no aparecen aquí.",
    empty: "Aún no hay cambios",
    emptyLine: "Aquí aparece lo que cambien tú o tu equipo.",
    emptyOwn: "Aquí aparece lo que cambies.",
    see: "Ver",
    undo: "Deshacer",
    undone: "Deshecho",
    more: "Mostrar más",
    moreFailed: "No cargó. Revisa tu Wi-Fi o tus datos e inténtalo de nuevo.",
    seeOf: (title: string) => `Ver: ${title}`,
    undoOf: (title: string) => `Deshacer: ${title}`,
  },
  /** `who` is a name or "Tú", and `what` is what they did. */
  who: {
    you: "Tú",
    left: "Alguien que dejó el equipo",
    yours: "Tu asistente de IA",
    of: (name: string) => `El asistente de IA de ${name}`,
    using: (key: string) => `con la clave ${quoted(key)}`,
    github: "GitHub",
  },
  parts: {
    name: "el nombre",
    one_line: "la línea",
    about: "la descripción",
    kind: "el tipo de juego",
    facts: "los datos útiles",
    other_websites: "los sitios web",
    files: "los archivos",
    age_rating: "la edad recomendada",
    release: "la fecha de salida",
    page_look: "los colores de la página",
    banner: "la portada",
    clips: "los clips",
    pictures: "las imágenes",
  },
  did: {
    part: (game: string, part: string) => `· cambio en ${part} de ${game}`,
    noBanner: (game: string) => `· portada quitada de la página de ${game}`,
    news: {
      added: (title: string) => `· novedad ${quoted(title)} escrita`,
      changed: (title: string) => `· novedad ${quoted(title)} cambiada`,
      gone: (title: string) => `· novedad ${quoted(title)} eliminada`,
    },
    extra: {
      added: (name: string) => `· ${name || "un extra"} agregado a la tienda`,
      changed: (name: string) => `· cambio en ${name || "un extra"}`,
      price: (name: string) => `· cambio en el precio de ${name || "un extra"}`,
      gone: (name: string) => `· ${name || "un extra"} eliminado`,
      off: (name: string) => `· ${name} retirado de la tienda`,
      on: (name: string) => `· ${name} de vuelta en la tienda`,
    },
    award: {
      added: (name: string) => `· logro ${quoted(name)} agregado`,
      changed: (name: string) => `· logro ${quoted(name)} cambiado`,
      gone: (name: string) => `· logro ${quoted(name)} eliminado`,
      off: (name: string) => `· logro ${quoted(name)} retirado`,
    },
    sent: (version: string | null, game: string) =>
      version ? `· versión ${version} de ${game} enviada` : `· ${game} enviado a revisión`,
    used: (version: string, back: boolean) => `· ${back ? "regreso" : "avance"} a la versión ${version}`,
    state: {
      draft: (game: string) => `· ${game} agregado`,
      taken_off: (game: string) => `· ${game} fuera de Ruken`,
      live: (game: string) => `· ${game} de vuelta en Ruken`,
      thrown_away: (game: string) => `· ${game} eliminado`,
    },
    joined: "· nueva incorporación al equipo",
    undid: (whose: string, what: string) => `· se deshizo ${whose} ${what}`,
    yourOwn: "tu cambio",
    their: (name: string) => `el cambio de ${name}`,
    nobodys: "el cambio",
    /** What was undone, in few words, after "tu cambio" or "el cambio de Leo". */
    change: {
      extra: (name: string) => `en ${name || "un extra"}`,
      price: (name: string) => `en el precio de ${name || "un extra"}`,
      award: (name: string) => `en ${quoted(name)}`,
      news: (title: string) => `en ${quoted(title)}`,
      part: (part: string) => `en ${part}`,
    },
  },
  line: {
    ok: (who: string) => (who === "Tú" ? "dijiste que sí" : `${who} dijo que sí`),
    checked: "revisado por Ruken",
    waits: "los jugadores aún no lo tienen",
    role: (role: string) => role,
    team: "esto se cambia en Equipo",
    arrow: (before: string, after: string) => `${before} → ${after}`,
  },
  seen: {
    before: "antes",
    after: "después",
    empty: "Aún nada",
    gone: "Eliminado",
    done: "Listo",
    game: "Juego",
    inStore: "En la tienda",
    outOfStore: "Fuera de la tienda",
    title: (change: string) => change[0]!.toUpperCase() + change.slice(1),
    name: "Nombre",
    words: "Qué dice",
    price: "Precio",
    lastDay: "Último día",
    how: "Cómo conseguirlo",
    secret: "Secreto",
    yes: "Sí",
    no: "No",
    update: "Novedad",
    colours: "Colores y letra del título",
    own: "Los colores de Ruken",
  },
  undo: {
    ask: (change: string) => `¿Deshacer ${change}?`,
    now: "Los jugadores ven de inmediato lo que había antes. Volver atrás no necesita revisión. Tu equipo lo ve en el Historial.",
    nowOwn: "Los jugadores ven de inmediato lo que había antes. Volver atrás no necesita revisión.",
    unsent: "Este cambio nunca llegó a los jugadores, así que para ellos no cambia nada.",
    check:
      "Lo que había antes espera en el juego hasta que lo envíes a revisión. Mientras tanto, los jugadores conservan lo que tienen.",
    yes: "Deshacerlo",
    keep: "Conservarlo",
    busy: "Deshaciendo",
    failed: "No se deshizo. Revisa tu Wi-Fi o tus datos e inténtalo de nuevo.",
    done: "Volvió a estar como antes.",
    waits: "Volvió a estar como antes. Envíalo a revisión desde la pantalla del juego.",
  },
  wrong: {
    newer:
      "Esto se cambió otra vez después, así que no se puede deshacer desde aquí. Deshaz primero el cambio más nuevo o cámbialo en el juego.",
    sendYourself:
      "Esta clave puede cambiar tus juegos, pero no enviarlos a revisión. Mira lo nuevo en Estudio y envíalo desde ahí.",
    many: "Espera un minuto e inténtalo de nuevo.",
    closed: "No encontramos eso.",
  },
  cli: {
    row: (id: number | null, title: string, line: string, undo: boolean) =>
      `${id === null ? "" : `#${id} `}${title}\n    ${line}${undo ? " · se puede deshacer" : ""}`,
    none: "Aún no hay cambios.",
    undone: "Volvió a estar como antes. Si los jugadores ya tenían el cambio, envía el juego a revisión.",
  },
} satisfies HistoryWords;
