import { countsIn } from "../counts.ts";
import type { PeopleWordsShape } from "./shape.ts";

const counts = countsIn("es");
const retry = "Reintentar";
const connection = "Revisa tu Wi‑Fi o tus datos e inténtalo de nuevo.";
const restrictLine = "Las respuestas que te deje solo las verá esa persona.";

export const words = {
  locale: "es",
  menu: {
    more: "Más", signIn: "Primero inicia sesión", report: "Denunciar esta página",
    mute: "Silenciar", unmute: "Dejar de silenciar", restrict: "Restringir", unrestrict: "Dejar de restringir", block: "Bloquear", unblock: "Desbloquear",
    memberMute: "Oculta sus reposts y reseñas. No se le avisa.",
    makerMute: "Oculta sus clips de tu feed. Los juegos que tienes siguen funcionando.",
    unrestrictLine: "Todo el mundo vuelve a ver las respuestas que te deja.",
    restrictLine, memberBlock: "No puede ver tu página ni encontrarte.",
    makerBlock: "Oculta sus juegos y dejas de seguir a este autor. Los juegos que tienes siguen funcionando.",
    muteToo: (name: string) => `Silenciar también a ${name}`,
    mutedToo: (name: string) => `También silenciaste a ${name}.`,
    failed: `No se pudo hacer. ${connection}`, retry,
  },
  ask: {
    block: (name: string) => `¿Bloquear a ${name}?`,
    blocking: "Bloqueando", blockLine: "No puede ver tu página, encontrarte ni responderte.",
    blockHint: "No se le avisa. Puedes desbloquear cuando quieras en Ajustes, Personas.",
    maker: "Sus juegos desaparecen de la búsqueda y de tu feed, y dejas de seguir a este autor. Los juegos y extras que tienes siguen funcionando desde tu biblioteca.",
    restrict: (name: string) => `¿Restringir a ${name}?`,
    restricting: "Restringiendo",
    restrictLine: "Las respuestas que deje en tus reseñas y conversaciones solo las verá esa persona. Tú puedes seguir viendo su página. No se le avisa.",
    cancel: "Cancelar", retry,
  },
  toast: {
    undo: "Deshacer", muted: (name: string) => `Silenciaste a ${name}.`,
    unmuted: "Sus reposts y reseñas se muestran otra vez.", makerUnmuted: "Sus clips se muestran otra vez.",
    restricted: (name: string) => `Restringiste a ${name}. ${restrictLine}`,
    unrestricted: (name: string) => `Dejaste de restringir a ${name}.`,
    blocked: (name: string) => `Bloqueaste a ${name}.`, unblocked: (name: string) => `Desbloqueaste a ${name}`,
  },
  list: {
    title: "Personas", unmuted: (name: string) => `Dejaste de silenciar a ${name}`, blocked: "Bloqueadas", muted: "Silenciadas", restricted: "Restringidas",
    count: (n: number) => n === 0 ? "Nadie" : counts(n, { one: "# persona", other: "# personas" }),
    empty: "No hay nadie aquí", hint: "Aquí aparecen las personas que bloqueas, silencias o restringes.",
    failed: "Esta lista no cargó", connection, retry, more: "Mostrar más", loading: "Cargando",
  },
  friendsSee: {
    title: "Lo que ven tus amigos", line: "Tus amigos son las personas que sigues y que también te siguen. Ven esto en tu página.",
    playing: "Lo que estoy jugando", played: "Lo que jugué", earned: "Lo que conseguí",
    hint: "Logros en los juegos", failed: `No se guardó. ${connection}`,
  },
  activity: {
    title: "Lo que ven tus amigos", playing: "Jugando ahora", played: "Jugó esta semana", earned: "Acaba de conseguir",
    award: (title: string, game: string) => `${title}, en ${game}`,
  },
  follows: {
    // Under the number on a page. `counted` is the number and its word on one line.
    followers: (n: number) => n === 1 ? "Seguidor" : "Seguidores", following: () => "Siguiendo",
    counted: { followers: (shown: string, n: number) => `${shown} ${n === 1 ? "seguidor" : "seguidores"}`, following: (shown: string) => `Siguiendo a ${shown}` },
    search: "Buscar", follow: "Seguir", unfollow: "Dejar de seguir",
    noFollowers: "Aún no hay seguidores", followersHint: "Aquí aparecen quienes siguen esta página.",
    noFollowing: "Aún no sigue a nadie", followingHint: "Aquí aparecen las personas que sigue.",
    noMatch: "Sin resultados", spelling: "Revisa cómo está escrito o prueba con una palabra más corta.", everyone: "Mostrar a todos",
    failed: "Esta lista no cargó", moreFailed: "No cargaron más", connection, retry, more: "Mostrar más", loading: "Cargando",
  },
  video: {
    title: "Calidad de video", auto: "Automática", autoLine: "La mejor que permita tu conexión",
    save: "Ahorrar datos", saveLine: "Los clips se ven menos nítidos y usan menos datos",
    best: "La mejor", bestLine: "Los clips más nítidos, usa más datos que las demás",
    hint: "Para los clips del feed y de las páginas de juegos. Los juegos eligen la suya.", device: "En este dispositivo",
  },
  page: {
    friends: "Solo los amigos pueden ver más.", private: "Solo tú puedes ver tu página", publish: "Publicar mi página",
    reposts: "Reposts", reviews: "Reseñas", reviewCount: (n: number) => n === 1 ? "Reseña" : "Reseñas", noReposts: "Aún no hay reposts", repostsHint: "Los reposts aparecen aquí.",
    noReviews: "Aún no hay reseñas", reviewsHint: "Las reseñas aparecen aquí.", showAgain: "Volver a mostrar",
    failed: `No cargó. ${connection}`, retry, back: "Volver al feed", more: "Mostrar más",
  },
  search: { signIn: "Inicia sesión para encontrar personas.", games: (n: number) => counts(n, { one: "# juego", other: "# juegos" }) },
} satisfies PeopleWordsShape;
