import type { EditionWords } from "./shape.ts";

// Every word about the versions players pick from (Slice 4b): the game's page, Studio and what is said when something is wrong.
export const words = {
  /** On the game's page. */
  pick: {
    title: "¿Cuál quieres?", everyone: "Para todos", usual: "La de siempre", line: (game: string) => `${game} como lo juega la mayoría.`, play: "Jugar",
  },
  card: {
    title: "Versiones que eligen los jugadores", everyone: "Para todos", these: "Estos archivos", its: "Sus propios archivos", noFiles: "Aún sin archivos",
    from: (branch: string) => `rama ${branch}`, main: "rama principal", adults: "solo para adultos", all: "para todos",
    ages: (name: string) => `${name}: sus propias respuestas sobre la edad`, must: "Debe quedar en 18+", says: (age: string) => `Queda en ${age}`,
    answer: "Responder", change: "Cambiar", changeOf: (name: string) => `Cambiar ${name}`, add: "Agregar una versión",
    line: "Agrega todas las que quieras, cada una con su nombre y sus archivos. Los jugadores eligen cuál jugar. Una versión para adultos solo la ve " +
      "la gente que demostró su edad, y solo un autor de 18 años o más puede enviarla. Nuestro equipo revisa cada una antes de publicarla. " +
      "Los clips y las imágenes son los mismos para todas, así que deben ser aptos para todos.",
    failed: "Tus otras versiones no cargaron. Inténtalo de nuevo en un minuto.",
  },
  add: {
    title: "Agregar una versión", name: "¿Cómo se llama?", nameHint: "Por ejemplo: Versión sin censura.",
    line: "¿Qué tiene de diferente, en pocas palabras?", lineHint: "Los jugadores lo leen al elegir. Por ejemplo: Más sangre y jefes que dan más miedo.",
    who: "¿Para quién es?", everyone: "Para todos", everyoneLine: "La puede elegir cualquiera para quien sea apta según tus respuestas.",
    adults: "Solo para adultos", adultsLine: "Solo la ve la gente que demostró tener 18 años o más.",
    young: "Solo un autor de 18 años o más puede agregar una para adultos.", go: "Agregarla",
  },
  page: {
    words: "Nombre y texto", files: "Sus archivos", filesNone: "Elige de dónde salen sus archivos.", get: "Traer estos archivos", getting: "Trayéndolos…", got: "Ya tenemos sus archivos.",
    ages: "Qué contiene", agesNone: "Dinos qué contiene y calculamos su edad.", save: "Guardar", saved: "Guardado.",
    send: "Enviarla a revisión", sending: "Enviando…", again: "Enviarla otra vez", play: "Probarla",
    left: "Antes de poder enviarla", needs: { files: "Agrega sus archivos.", ages: "Di qué contiene.", live: "Primero publica tu juego en Ruken." },
    waiting: "Nuestro equipo la está revisando", waitingLine: "Nuestro equipo revisa cada versión antes de publicarla. Si la cambias ahora, envíala otra vez.",
    waitingAdults: "Nuestro equipo revisa cada versión 18+ antes de publicarla. Esta solo la reciben adultos que demostraron su edad.",
    live: "Publicada", liveLine: "Los jugadores ya pueden elegirla.", newer: "La cambiaste. Los jugadores conservan la que tienen hasta que la envíes y digamos que sí.",
    draft: "Aún sin enviar", sentBack: "Devuelta", sent: (days: string) => `Enviada ${days}`, since: (days: string) => `Los jugadores la recibieron ${days}`,
    off: "Descartarla", ask: (name: string) => `¿Descartar ${name}?`, askLine: "Se eliminan sus archivos y ya nadie puede jugarla. No se puede deshacer.",
    keep: "Conservarla", failed: "No se guardó. Inténtalo de nuevo.", back: "Versiones", from: (where: string) => `de ${where}`,
  },
  wrong: {
    name: "Escribe un nombre de 3 a 40 letras.", same: "Ya tienes una versión con ese nombre. Elige otro.",
    line: "Di qué tiene de diferente, en 60 letras como máximo.", who: "Di para quién es.",
    fixed: "Los jugadores ya tienen esta versión, así que no se puede cambiar para quién es. Mejor agrega otra versión.",
    adult: "Solo un autor de 18 años o más puede tener una versión para adultos.",
    young: "Esta versión es para adultos, así que debe quedar en 18+. Con tus respuestas, queda en una edad menor. Conviértela en una versión para todos o cambia tus respuestas.",
    old: "Queda en 18+, y esta versión es para todos. Mejor agrega una para adultos.",
    files: "Primero agrega sus archivos.", ages: "Primero di qué contiene.", live: "Puedes enviarla cuando tu juego esté en Ruken.",
    sites: "Cambiaron los sitios web que usa tu juego. Trae otra vez los archivos de esta versión y luego envíala.",
    nothing: "Los jugadores ya tienen esto. Primero cambia algo.", missing: "No encontramos esa versión.", many: "Ya son 20 versiones. Descarta una primero.",
    invalid: "No funcionó. Inténtalo de nuevo.",
  },
} satisfies EditionWords;
