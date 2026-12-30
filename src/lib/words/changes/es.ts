import { countsIn } from "../counts.ts";
import type { ChangesWords } from "./shape.ts";

// The words of an Owner's OK (slice 4b): what someone who can edit a studio's games changed, and an Owner's yes to it.
const counts = countsIn("es");
const who = (name: string | null) => name ?? "Alguien";

export const words = {
  locale: "es",
  /** Who changed it. Null is someone who left the team. */
  title: {
    page: (name: string | null, game: string) => `${who(name)} cambió la página de ${game}`,
    first: (name: string | null, game: string) => `${who(name)} quiere enviar ${game} a revisión`,
    /** Nobody asked, or an Owner sent it back already. */
    new: (game: string) => `Novedades en ${game}`,
    award: (name: string | null, award: string, game: string) => `${who(name)} escribió “${award}” para ${game}`,
    language: (name: string | null, language: string, game: string) => `${who(name)} agregó ${language} a ${game}`,
  },
  needs: "Necesita tu visto bueno antes de que lo revisemos.",
  needsLine: "Necesita el visto bueno de un Titular antes de que lo revisemos",
  look: "Revisarlo",
  page: {
    lede: "Míralo bien. Cuando digas que sí, lo revisamos antes de que los jugadores lo vean.",
    back: "Tus juegos",
    yes: "Sí, enviarlo a revisión",
    busy: "Enviando",
    no: (name: string | null) => (name === null ? "Devolverlo" : `Devolverlo a ${name}`),
    before: "antes",
    nothing: "antes (no se quitó nada)",
    change: (name: string | null) => (name === null ? "el cambio" : `el cambio de ${name}`),
    empty: "Aún nada",
    pictures: (n: number) => counts(n, { one: "# imagen nueva", other: "# imágenes nuevas" }),
    clips: (n: number) => counts(n, { one: "# clip nuevo", other: "# clips nuevos" }),
    allPictures: "Imágenes",
    allClips: "Clips",
    noPicture: "Ya no hay imagen",
    tells: "Tus seguidores recibirán el aviso cuando se publique.",
    files: "Archivos nuevos del juego",
    clip: (n: number) => `Clip ${n}`,
    see: (n: number) => `Imagen ${n}`,
    banner: "Imagen de portada",
    colours: "Colores y letra del título",
    post: (title: string) => `Novedad: ${title}`,
    getting: "Este clip aún no está listo para verse.",
    deal: "Primero acepta el acuerdo de autor",
    failed: "No se pudo enviar. Revisa tu Wi-Fi o tus datos e inténtalo de nuevo.",
  },
  sendBack: {
    title: (name: string | null) => (name === null ? "¿Devolverlo?" : `¿Devolverlo a ${name}?`),
    line: (name: string | null) =>
      name === null
        ? "Di qué hay que cambiar. Tu equipo lo ve en el juego."
        : `Dile a ${name} qué hay que cambiar. ${name} lo ve en la bandeja del estudio.`,
    label: "¿Qué hay que cambiar?",
    letters: (n: number, most: number) => `${n} de ${most} letras`,
    yes: "Devolverlo",
    busy: "Enviando",
    done: (name: string | null) =>
      name === null ? "Devuelto." : `Devuelto a ${name}. ${name} ve el motivo en la bandeja del estudio.`,
    /** In a team that sends no notes: for the Owner, and what whoever asked reads in place of one. */
    quiet: "Las notas están desactivadas en este equipo. Dile a la persona qué hay que cambiar.",
    instead: "Las notas están desactivadas en este equipo. Pregunta a un Titular qué hay que cambiar.",
  },
  sent: "Enviado a revisión. Te avisaremos en la bandeja del estudio.",
  /** For whoever changed it, on the game. */
  mine: {
    ask: "Pedir el visto bueno de un Titular",
    again: "Pedir otra vez",
    asked: "Espera el visto bueno de un Titular. Todavía puedes cambiarlo.",
    unasked: "Los jugadores siguen viendo la versión anterior. Pídeselo a un Titular cuando termines.",
    by: (name: string) => `Lo cambió ${name}`,
    back: (name: string | null) => (name === null ? "Un Titular lo devolvió" : `${name} lo devolvió`),
    files: "Un Titular agrega los archivos del juego y los sitios web que usa.",
    checking: "Ruken lo está revisando. Podrás cambiarlo otra vez después.",
    draftAsked: "Espera el visto bueno de un Titular",
    awardAsked: "Espera el visto bueno de un Titular. Todavía puedes cambiarlo.",
    up: "Un Titular puede quitar lo que los jugadores ya ven.",
    unsent: "Guardado. Espera junto a los demás cambios. Envíalos desde la pantalla del juego en Estudio.",
    saved: "Guardado. Pide el visto bueno de un Titular en la pantalla del juego en Estudio.",
  },
  inbox: {
    back: (name: string | null, what: string) =>
      name === null ? `Te devolvieron ${what}` : `${name} devolvió ${what}`,
    page: (game: string) => `la página de ${game}`,
    award: (award: string) => `“${award}”`,
    language: (language: string, game: string) => `${language} para ${game}`,
  },
  yourGames:
    "Aquí puedes editar: cambias páginas de juegos, clips, novedades, logros, idiomas y conversaciones, y un Titular da el visto bueno a cada cambio. Solo un Titular agrega juegos.",
  wrong: {
    owner: "Eso solo lo puede hacer un Titular.",
    checking: "Ruken lo está revisando. Podrás cambiarlo otra vez después.",
    up: "Los jugadores ya ven eso. Pídele a un Titular que lo quite.",
    changed: "Cambió mientras lo revisabas. Míralo otra vez.",
    why: "Di qué hay que cambiar.",
    long: "Usa 300 letras como máximo.",
    gone: "Aquí ya no hay nada que necesite el visto bueno de un Titular.",
    off: "Un Titular quitó este juego de Ruken, así que ahora solo un Titular puede cambiarlo.",
    left: "Ya no puedes cambiar este juego.",
    award: "Mira lo que dice en Estudio y envíalo desde ahí.",
    look: "Otra persona de tu equipo también cambió este juego. Mira lo nuevo del juego en Estudio y envíalo desde ahí.",
  },
  cli: {
    ok: (game: string) => `${game} se envió a revisión.`,
    back: "Devuelto.",
    none: "Nada en este estudio necesita el visto bueno de un Titular.",
    ownStudio: "Estás trabajando en tu propio estudio, así que ahí nada necesita el visto bueno de un Titular.",
  },
} satisfies ChangesWords;
