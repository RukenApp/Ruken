import { countsIn } from "../counts.ts";
import type { ReviewWords } from "./shape.ts";

const counts = countsIn("es");

export const words = {
  changeShort: "Cambiar",
  beKind: "Sé amable. Otras personas lo leerán.",
  saveFailed: "No se guardó.",
  checkConnection: "Revisa tu Wi-Fi o tus datos e inténtalo de nuevo.",
  title: "Reseñas",
  mine: "Tu reseña",
  write: "Escribir una reseña",
  change: "Cambia tu reseña",
  save: "Guardar cambios",
  remove: "Eliminar mi reseña",
  pick: "Elige una estrella",
  missing: "Primero elige cuántas estrellas.",
  stars: ["no es para mí", "está bien", "bueno", "muy bueno", "me encanta"],
  friend: "¿Se lo recomendarías a un amigo?",
  yes: "Sí",
  no: "No",
  helpful: "¿Te sirvió?",
  posted: "Tu reseña está publicada",
  saved: "Guardado",
  deleted: "Tu reseña se eliminó",
  failed: "No se envió.",
  how: "¿Cuántas estrellas?",
  post: "Publicar mi reseña",
  thought: "¿Qué te pareció?",
  placeholder: "¿Qué te gustó? ¿Qué podría mejorar?",
  maker: "Autor",
  makerNote: "No puedes hacer una reseña de tu propio juego.",
  count: (n: number) => counts(n, { one: "# reseña", other: "# reseñas" }),
  allCount: (n: number) => (n === 1 ? "Todas las reseñas" : counts(n, { other: "Ver las # reseñas" })),
  time: (s: number) =>
    s < 3600
      ? counts(Math.floor(s / 60), { one: "# minuto", other: "# minutos" })
      : counts(Math.floor(s / 3600), { one: "# hora", other: "# horas" }),
  played: (time: string) => `Jugó ${time}`,
  show: (time: string) => `Mostrar que jugué ${time}`,
  picked: (stars: string, description: string) => `${stars}: ${description}`,
  takenDown: "Ruken retiró esto.",
  none: "Aún no hay reseñas",
  loadFailed: "Las reseñas no cargaron",
  all: "Todas las reseñas",
  more: "Mostrar más reseñas",
  noScore: "Aún sin puntuación",
  threshold: "La puntuación aparece después de 3 reseñas.",
  fresh: "Nuevo",
  loved: "A los jugadores les encanta",
  fromPlaytest: "Jugó en la prueba",
  changed: "editada",
  keepPlaying: "Seguir jugando",
  sort: { helpful: "Más útiles", newest: "Más nuevas", lowest: "Las más bajas primero", playtest: "De testers" },
  wait: (minutes: number) =>
    `Puedes escribir una reseña después de jugar 15 minutos. ${counts(minutes, { one: "Falta # minuto.", other: "Faltan # minutos." })}`,
  recommend: (percent: number) => `El ${percent}% se lo recomendaría a un amigo`,
} satisfies ReviewWords;
