import { countsIn } from "../counts.ts";
import type { YouWords } from "./shape.ts";

const counts = countsIn("es");

export const words = {
  title: "Tú",
  private: "Solo tú ves esto.",
  keep: "Seguir jugando",
  wishlistNews: "Te avisaremos en tu bandeja el día que salga cada uno.",
  library: "Biblioteca de juegos",
  tabName: "Biblioteca",
  owned: "Lo que tienes",
  mine: "Mis juegos",
  find: "Buscar juegos",
  games: (n: number) => (!n ? "Aún ninguno" : counts(n, { one: "# juego", other: "# juegos" })),
  tabs: { played: "Jugados", wishlist: "Lista de deseos", playtests: "Pruebas" },
  lists: { saved: "Guardados", liked: "Me gusta", reposts: "Reposts", sent: "Enviados" },
  empty: {
    played: ["Aún no has jugado nada", "Los juegos que juegues aparecerán aquí."],
    wishlist: ["Tu lista de deseos está vacía", "Toca Lista de deseos en un juego que aún no haya salido."],
    playtests: ["Aún no hay pruebas", "Cuando un autor te invite a probar un juego, aparecerá aquí."],
    owned: ["Aún no has comprado nada", "Los extras que compres en un juego aparecerán aquí."],
    saved: ["Aún no has guardado nada", "Los juegos que guardes aparecerán aquí."],
    liked: ["Aún no has dado me gusta", "Los juegos que te gusten aparecerán aquí."],
    reposts: ["Aún no hay reposts", "Tus reposts aparecerán aquí."],
    sent: ["Aún no has enviado nada", "Los juegos que envíes a tus amigos aparecerán aquí."],
  },
  friends: (n: number) => counts(n, { one: "Enviado a # amigo", other: "Enviado a # amigos" }),
  gone: "Ya no está en Ruken · Se conservan tus partidas guardadas",
  today: "Hoy",
  yesterday: "Ayer",
  daysAgo: (days: number) => counts(days, { one: "Hace # día", other: "Hace # días" }),
  weeksAgo: (weeks: number) => (weeks === 1 ? "La semana pasada" : counts(weeks, { other: "Hace # semanas" })),
  inMonth: (month: string) => `En ${month}`,
  failed: "No se guardó.",
  undoFailed: "No se deshizo.",
  duration: (seconds: number) => {
    const hours = Math.floor(seconds / 3600),
      minutes = Math.floor(seconds / 60);
    if (hours) return counts(hours, { one: "# hora", other: "# horas" });
    return minutes === 0 ? "Menos de un minuto" : counts(minutes, { one: "# minuto", other: "# minutos" });
  },
  played: (time: string) => `Tiempo jugado: ${time}`,
  out: (day: string, month: string, time: string) => `Sale el ${day} de ${month}, ${time}`,
  now: "Ya disponible",
  invited: "Te invitaron a probarlo",
  asked: "Pediste probarlo",
  remove: "En tu lista de deseos. Quitarlo",
  play: (game: string) => `Jugar ${game}`,
  history: (time: string, day: string) => `${time} · ${day}`,
  about: "Tu feed aprende de lo que ves, juegas y tocas.",
  parent:
    "Ves los mismos juegos que todo el mundo. Cuando tu madre o padre diga que sí, tu feed aprende lo que te gusta.",
  on: "Desactívalo para ver los mismos juegos que todo el mundo.",
  off: "Está desactivado. Ves los mismos juegos que todo el mundo.",
  more: "Más de",
  less: "Menos de",
  nothing: "Aún nada",
  watch: "Mira unos clips y va aprendiendo.",
  fresh: "Reiniciar mi feed",
  starting: "Reiniciando",
  started: "Feed reiniciado",
  again: "Tu feed empieza otra vez, como el primer día.",
  removeChip: (name: string) => `Quitar: ${name}`,
} satisfies YouWords;
