import { agoIn } from "../relative-time.ts";
import type { HelperWords } from "./shape.ts";

// The words about keys that let an AI helper, a script or GitHub act for a maker (slice 4b).
export const words = {
  locale: "es",
  ago: agoIn("es", "hace un momento"),
  page: {
    title: "Asistentes de IA y claves",
    line: "Todo lo que puedes hacer aquí también lo puede hacer tu asistente de IA: agregar un juego, responder las preguntas, enviarlo y leer tus números.",
    back: "Tu estudio",
    set: {
      signIn: "npx @ruken/cli sign-in",
      mcp: "npx @ruken/cli mcp",
      copy: "Copiar",
      title: "Configura tu asistente de IA",
      one: "1. Escribe esto una vez en la computadora donde está tu asistente de IA. Luego presiona Sí en Ruken y elige lo que puede hacer:",
      two: "2. Pega esto donde tu asistente de IA agrega herramientas:",
      three:
        "3. Dile lo que quieres, por ejemplo: “Envía la versión más nueva de Moss Runner y publica las novedades”.",
    },
    keys: "Claves",
    keysLine: (maker: string) =>
      `Una clave permite que un asistente o un script actúe en nombre de ${maker}, y no puede hacer más de lo que puedes hacer tú ahí. Solo tú puedes ver o quitar tus claves, y el Historial dice cuál hizo cada cambio.`,
    own: "tus propios juegos",
    none: "Aún no hay claves.",
    make: "Crear una clave",
    remove: "Quitar",
    removeOf: (name: string) => `Quitar la clave ${name}`,
    copy: "Copiar la clave",
    made: "Clave creada. Cópiala ahora: solo la mostramos una vez.",
    fresh: "nueva",
    used: (ago: string) => `usada ${ago}`,
    unused: (ago: string) => `creada ${ago}, aún sin usar`,
    stopped: "no se usó en 90 días, así que dejó de funcionar",
    script: "¿Un equipo grande? Los mismos comandos funcionan en tus propios scripts. Pon una clave en RUKEN_KEY.",
    computers: "Las computadoras donde dijiste que puede hacerlo todo están en Ajustes.",
    see: "Tus computadoras",
  },
  /** What a key can do. The three are the roles of a team. */
  role: { owner: "Titular", edit: "Puede editar", numbers: "Puede ver los números" },
  roleLine: {
    owner: "Todo lo que hay ahí, incluidos los precios, el envío de juegos y el equipo.",
    edit: "Páginas de juegos, clips, novedades, logros y conversaciones. En un estudio, pide el visto bueno de un Titular antes de enviar algo a revisión.",
    numbers: "Solo números y reseñas. No puede cambiar nada.",
  },
  editOwn: "Páginas de juegos, clips, novedades, logros y conversaciones. Tú envías a revisión lo que cambió.",
  ownerOwn: "Todo lo que hay ahí, incluidos los precios y el envío de juegos.",
  make: {
    title: "Crear una clave",
    name: "¿Para qué es?",
    example: "Por ejemplo: Computadora de compilación",
    can: "Qué puede hacer",
    go: "Crear la clave",
    busy: "Creando",
  },
  remove: {
    ask: (name: string) => `¿Quitar ${name}?`,
    line: "Lo que use esta clave deja de funcionar de inmediato. Puedes crear una clave nueva cuando quieras.",
    yes: "Quitar",
    keep: "Conservarla",
    busy: "Quitando",
    done: "Clave quitada",
  },
  github: {
    title: "Enviar versiones nuevas desde GitHub",
    on: "Cuando pones archivos nuevos en GitHub para un juego publicado, los enviamos a revisión en una hora más o menos. No se envía nada mientras otra cosa de ese juego te esté esperando.",
    agree: "Ahora mismo no se envía nada porque cambió nuestro acuerdo de autor. Envía tú un juego una vez y acéptalo.",
    off: "Desactivado. Los archivos nuevos en GitHub esperan hasta que los envíes desde Versiones.",
    by: (name: string) => `Lo activó ${name}.`,
    only: "Esto lo puede cambiar un Titular.",
  },
  /** The page that lets a computer in, where someone picks what it may do. */
  let: {
    can: "Qué puede hacer",
    all: "Todo lo que puedes hacer tú",
    allLine:
      "Igual que tú: en tus propios juegos, en todos tus estudios y como jugador. Puede leer tu bandeja y tu biblioteca de juegos, y publicar en tu nombre.",
    for: (maker: string) =>
      `Las demás opciones son solo para ${maker}. Puedes quitarla cuando quieras en Asistentes de IA y claves.`,
    done: "Puedes cerrar esta página y volver a tu terminal.",
    see: "Ver tus claves",
  },
  wrong: {
    name: "Di para qué es la clave.",
    long: "Usa 60 letras como máximo.",
    many: "Demasiados intentos. Espera un rato e inténtalo de nuevo.",
    full: "Tienes 20 claves. Quita una primero.",
    gone: "Ya no puedes crear esa clave aquí.",
    signedOut: "Se cerró tu sesión. Vuelve a iniciarla e inténtalo una vez más.",
    failed: "No se guardó. Revisa tu Wi-Fi o tus datos e inténtalo de nuevo.",
  },
  cli: {
    no: "Esta clave no puede hacer eso. Es para un solo autor, con un solo rol. Mira ruken.io/make/studio/keys.",
    none: "Aún no hay claves.",
    role: "Elige lo que puede hacer: --role edit o --role numbers. Solo el sitio crea una clave que puede hacerlo todo.",
    noKey: "No tienes ninguna clave con ese nombre. Míralas con: ruken keys",
    two: "Tienes más de una clave con ese nombre. Quítala en ruken.io/make/studio/keys.",
  },
} satisfies HelperWords;
