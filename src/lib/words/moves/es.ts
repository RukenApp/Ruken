import type { MovesWords } from "./shape.ts";

// The words of moving a game someone already has into a studio of theirs (slice 4b).
export const words = {
  locale: "es",
  title: "Pasar un juego a un estudio",
  back: "Tus juegos",
  /** The way there, on Your games: from their own, and from a studio. */
  row: "Pasar un juego a un estudio",
  bring: "Traer aquí uno de tus juegos",
  line: "Los jugadores conservan sus partidas guardadas, y el juego conserva sus reseñas y seguidores. Un juego que ya salió sigue publicado.",
  which: "¿Qué juego?",
  where: "¿A qué estudio?",
  what: "Qué cambia",
  changes: {
    owners:
      "Los Titulares del estudio pueden cambiarlo todo y leer las preguntas que te enviaron los jugadores. El resto del equipo puede ver sus números, y quienes pueden editar pueden cambiar su página.",
    page: "Su página dice que lo hizo el estudio. Quienes te siguen se quedan contigo, y lo que escribiste en sus conversaciones conserva tu nombre. Las personas que bloqueaste dejan de estar bloqueadas en él.",
    history:
      "Su historial va con él, así que los Titulares y quienes pueden editar ven qué se cambió y quién lo hizo. Las claves de tus propios juegos dejan de abrirlo, y las del estudio sí pueden.",
    github: "Si sus archivos vienen de GitHub, conecta GitHub en el estudio antes de enviar otros nuevos.",
  },
  go: "Pasarlo",
  busy: "Pasando",
  ask: (game: string, studio: string) => `¿Pasar ${game} a ${studio}?`,
  askLine: "Desde entonces es del estudio. No puedes traerlo de vuelta.",
  keep: "Dejarlo donde está",
  moved: "Listo. El juego ya está aquí.",
  /** Why a game stays where it is, under its name. */
  stays: {
    waiting: "Lo estamos revisando. Podrás pasarlo cuando terminemos.",
    down: "Ruken lo retiró, así que no se puede pasar.",
    money: "Ya ganó dinero, y aún no podemos pasar eso.",
  },
  noGames: "No tienes juegos propios para pasar.",
  noStudio: "Primero necesitas un estudio. Crea uno y vuelve aquí.",
  start: "Crear un estudio",
} satisfies MovesWords;
