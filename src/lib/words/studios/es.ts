import { countsIn } from "../counts.ts";
import type { StudiosWords } from "./shape.ts";

// The words of a studio's team (slice 4b): Your studios, starting one, the team, an invite, and leaving.
const counts = countsIn("es");
const people = (n: number) => n === 1 ? "Solo tú" : counts(n, { other: "# personas" });
const games = (n: number) => counts(n, { one: "# juego", other: "# juegos" });

export const words = {
  locale: "es",
  role: { owner: "Titular", edit: "Puede editar", numbers: "Puede ver los números" },
  roleLine: {
    owner: "Todo, incluidos el equipo, los precios y quitar un juego de Ruken.",
    edit: "Páginas de juegos, clips, novedades, logros y conversaciones. Un Titular aprueba cada cambio antes de que lo revisemos. No incluye el equipo, los precios ni quitar un juego.",
    numbers: "Solo números y reseñas. No puede cambiar nada.",
  },
  /** The way to the team, on Your games. */
  tile: { own: "Tu propio estudio", team: (role: string) => `${role} · equipo y ajustes`, switch: "Tus estudios", yours: "Trabajas en" },
  numbersOnly: "Aquí puedes ver los números. Toca un juego para ver sus números y reseñas. No puedes cambiar nada.",
  notLive: "Aún no está publicado, así que no hay números ni reseñas que ver.",
  noGames: "Aún no hay juegos aquí. Los agrega un Titular.",
  switch: {
    title: "Tus estudios", line: "Elige en cuál quieres trabajar.", own: "Solo tú", row: (role: string, n: number) => `${role} · ${games(n)}`,
    now: "Ahora trabajas aquí", start: "Crear un estudio", team: (studio: string) => `Equipo de ${studio}`,
  },
  /** A studio Ruken paused, for its team. */
  paused: {
    title: (studio: string) => `${studio} está en pausa`, closed: (studio: string) => `${studio} está cerrado`, row: (role: string) => `${role} · en pausa por decisión de Ruken`,
    askOwner: "Sus Titulares saben por qué.", stays: "Sus juegos se quedan donde están. El estudio se vuelve a abrir solo.", leaveLine: "Si se vuelve a abrir, un Titular puede invitarte de nuevo.",
    // As the page of a paused account says them (words/site, `held`), which only the pages about the site may read.
    until: (day: string) => `Hasta el ${day}.`, forGood: "Está cerrado para siempre.", why: "Motivo",
    reasons: {
      hateful: "Crueldad o incitación al odio", sexual: "Contenido sexual", scam: "Una estafa o robo de datos", copied: "Copiar el trabajo de otra persona",
      harassment: "Acosar a alguien", fraud: "Fraude", threats: "Amenazas", other: "Incumplir nuestras reglas",
    },
    asked: "Lo revisaremos otra vez. Te avisaremos pronto.", kept: "Lo revisamos otra vez. Mantenemos nuestra decisión.", help: "Pedir ayuda",
  },
  start: {
    title: "¿Cómo se llama tu estudio?", line: "Un estudio nuevo tiene su propia página, sus juegos y su equipo. Tu página y tus juegos se quedan como están.",
    name: "Nombre del estudio", address: "Su dirección", hint: (handle: string) => `Su página: ruken.io/@${handle || "..."}`,
    go: "Crear el estudio", busy: "Creando", young: "Puedes crear un estudio cuando cumplas 18 años. Antes de eso, un amigo puede invitarte al suyo.",
  },
  team: {
    title: (studio: string) => `Equipo de ${studio}`, count: people, back: "Tus juegos", you: (name: string) => `${name} (tú)`,
    shown: "se muestra en la página", hidden: "no se muestra en la página", show: "Mostrarme en la página del estudio", young: "No apareces en la página del estudio mientras tengas menos de 18 años.",
    invite: "Invitar a alguien", waiting: (role: string) => `${role} · esperando su sí`, takeBack: "Retirar", takeBackOf: (name: string) => `Retirar la invitación a ${name}`,
    change: (name: string) => `Cambiar lo que puede hacer ${name}`, who: "Quién puede hacer qué", page: "La página del estudio",
    money: "Estar en el equipo nunca cambia la parte del dinero de nadie.", leave: (studio: string) => `Salir de ${studio}`,
  },
  invite: {
    title: (studio: string) => `Invitar a ${studio}`, address: "Su nombre o enlace de Ruken", example: "leo o ruken.io/@leo", role: "Qué podrá hacer",
    go: "Enviar invitación", busy: "Enviando", sent: (name: string) => `Invitación enviada a ${name}`, back: (name: string) => `Invitación a ${name} retirada`,
  },
  change: {
    title: (name: string) => `Qué puede hacer ${name}`, save: "Guardar", busy: "Guardando", remove: (name: string) => `Quitar a ${name} del equipo`,
    owner: (name: string) => `¿Hacer Titular a ${name}?`, ownerLine: (name: string) => `${name} podrá cambiar los precios y el equipo, y quitar juegos de Ruken. Puedes volver a cambiarlo cuando quieras.`,
    ownerYes: "Hacer Titular", keep: "Dejarlo como está",
    removeAsk: (name: string) => `¿Quitar a ${name} del equipo?`, removeLine: (name: string) => `${name} ya no podrá abrir los juegos del estudio. Lo que hizo ${name} se queda.`, removeYes: "Quitar",
    saved: { owner: (name: string) => `${name} ya es Titular`, edit: (name: string) => `${name} ya puede editar`, numbers: (name: string) => `Ahora ${name} solo puede ver los números` }, removed: (name: string) => `${name} ya no está en el equipo`,
    notOwner: "Ahora mismo no puede ser Titular.", notEditor: "Ahora mismo solo puede ver los números.",
  },
  leave: {
    ask: (studio: string) => `¿Salir de ${studio}?`, line: "Ya no podrás abrir sus juegos. Un Titular puede invitarte de nuevo.", yes: "Salir", stay: "Seguir en el equipo",
    who: (studio: string) => `¿Quién se hace cargo de ${studio}?`, whoLine: "No tiene otro Titular, así que alguien debe cuidar de sus juegos cuando te vayas. Será Titular de inmediato, y le avisaremos.",
    heir: "Pasa a ser Titular. Todo queda como está.",
    keep: "Dar los juegos a Ruken", keepLine: "El estudio se cierra. Mantenemos sus juegos publicados, así que los jugadores conservan sus partidas guardadas y lo que compraron.",
    off: "Quitar los juegos de Ruken", offLine: "El estudio se cierra. Los jugadores ya no podrán encontrar ni jugar sus juegos.",
    go: (name: string) => `Hacer Titular a ${name} y salir`, busy: "Saliendo", next: "Siguiente",
    sure: (studio: string) => `¿Cerrar ${studio} para siempre?`, sureKeep: "Su página y su equipo desaparecen, y Ruken cuida de sus juegos. Nadie puede deshacerlo.", sureOff: "Su página, su equipo y sus juegos desaparecen. Nadie puede deshacerlo.", sureYes: "Cerrarlo",
  },
  join: {
    title: (by: string, studio: string) => `${by} te invitó a unirte a ${studio}`,
    as: { owner: "Serías Titular. Puedes cambiarlo todo, incluidos el equipo, los precios y quitar un juego de Ruken.",
      edit: "Podrías editar: cambias páginas de juegos, clips, novedades, logros y conversaciones, y un Titular aprueba cada cambio antes de que Ruken lo revise.",
      numbers: "Verías los números y las reseñas del estudio. No puedes cambiar nada." },
    seen: "Tu nombre y tu foto aparecen en la página del estudio. Puedes desactivarlo cuando quieras.", seenYoung: "El equipo puede ver tu nombre. No apareces en la página del estudio mientras tengas menos de 18 años.",
    yes: (studio: string) => `Unirme a ${studio}`, no: "No, gracias", busy: "Uniéndote",
    gone: "Esta invitación se retiró", goneLine: "Pregunta a quien la envió si crees que es un error.", inbox: "Volver a tu bandeja", inboxName: "Bandeja",
  },
  notice: {
    asked: (by: string, studio: string) => `${by} te invitó a unirte a ${studio}`, askedLine: "Mira qué podrías hacer ahí",
    handed: (studio: string) => `Ya eres Titular de ${studio}`, handedLine: "Puedes cambiarlo todo ahí.",
    held: (studio: string) => `Ruken puso en pausa ${studio}`, back: (studio: string) => `${studio} está de vuelta`, warned: (studio: string) => `${studio} recibió una advertencia`,
    joined: (name: string) => `${name} se unió al equipo`,
  },
  wrong: {
    name: "Ponle un nombre de 1 a 40 letras.", handle: "Usa de 3 a 30 letras minúsculas o números.", taken: "Esa dirección ya está en uso. Prueba con otra.",
    most: "Ya eres Titular de todos los estudios que puede tener una persona.", young: "Debes tener 18 años o más para esto.",
    person: "No puedes invitar a nadie con ese nombre. Revisa cómo está escrito o pídele su enlace de ruken.io.", notOwner: "Ahora mismo no puede ser Titular.", notEditor: "Ahora mismo solo puede ver los números.",
    member: "Ya está en el equipo.", asked: "Ya tiene una invitación. Falta que diga que sí.", full: "El equipo está completo.",
    last: "Primero di quién se hace cargo.", gone: "Eso cambió mientras lo mirabas. Vuelve a cargar la página.", many: "Eso es mucho de una vez. Espera un rato e inténtalo de nuevo.",
    failed: "No se pudo enviar. Revisa tu Wi-Fi o tus datos e inténtalo de nuevo.", signedOut: "Se cerró tu sesión. Iníciala e inténtalo de nuevo.",
  },
  cli: {
    ownStudio: "Estás trabajando en tu propio estudio, que no tiene equipo. Ejecuta npx @ruken/cli studios para ver los demás.", noStudio: "No puedes trabajar en un estudio con ese nombre. Ejecuta npx @ruken/cli studios para ver los tuyos.",
    noInvite: "No hay ninguna invitación de ese estudio. Ejecuta npx @ruken/cli invites para ver las tuyas.", noMember: "No hay nadie con ese nombre en el equipo, o no puedes cambiarlo aquí.",
    badRole: "A quien invites puede ver los números o editar. Para hacer Titular a alguien, entra en ruken.io.",
    numbersOnly: "En este estudio solo puedes ver los números. Pide a un Titular que cambie algo.", ownerOnly: "No puedes hacer eso en este estudio. Pídeselo a un Titular.",
  },
} satisfies StudiosWords;
