import type { UsingWords } from "./shape.ts";

export const words: UsingWords = {
  locale: "es",
  title: "Usar Ruken como",
  open: name => `${name}. Usar Ruken como otra cuenta`,
  you: "Tú",
  news: n => (n === 1 ? "1 novedad" : `${n} novedades`),
  start: "Crear un estudio nuevo",
  yours: "Tus juegos, partidas guardadas y ajustes siguen siendo tuyos, uses Ruken como quien lo uses.",
  failed: "No se pudo hacer. Revisa tu Wi-Fi o tus datos e inténtalo de nuevo.",
  gone: "Ya no puedes usar Ruken como ese estudio.",
  changed: {
    title: "Esta página ya no está al día",
    line: "La cuenta con la que usas Ruken cambió después de abrirla, así que no se guardó nada.",
    go: "Cargarla de nuevo",
  },
  team: "Solo lo ven los Titulares y quienes pueden editar.",
  followBack: "Seguir también",
  level: {
    owner: studio => `Todo: el equipo, los precios, su página y su nombre, y usar Ruken como ${studio}.`,
    edit: studio =>
      `Usa Ruken como ${studio}: seguir, dar me gusta, guardar y leer su bandeja. Los cambios en los juegos esperan el sí de un Titular.`,
    numbers: studio => `Ve los números. No puede usar Ruken como ${studio}.`,
  },
  did: {
    title: "Lo que hizo el equipo",
    way: "Quién siguió, dio me gusta, guardó y cambió qué",
    today: "Hoy",
    yesterday: "Ayer",
    left: "Alguien que dejó el equipo",
    follow: (who, whom) => (who ? `${who} empezó a seguir a ${whom}` : `Empezaste a seguir a ${whom}`),
    unfollow: (who, whom) => (who ? `${who} dejó de seguir a ${whom}` : `Dejaste de seguir a ${whom}`),
    like: (who, game) => (who ? `${who} dio me gusta a ${game}` : `Diste me gusta a ${game}`),
    unlike: (who, game) => (who ? `${who} quitó su me gusta de ${game}` : `Quitaste tu me gusta de ${game}`),
    save: (who, game) => (who ? `${who} guardó ${game}` : `Guardaste ${game}`),
    unsave: (who, game) => (who ? `${who} quitó ${game} de lo guardado` : `Quitaste ${game} de lo guardado`),
    as: studio => `como ${studio}`,
    only: studio => `Solo lo ven los Titulares y quienes pueden editar. Los demás solo ven ${studio}.`,
    empty: "Todavía nada",
    emptyLine: "Lo que el equipo sigue, marca con me gusta, guarda y cambia aparece aquí.",
  },
};
