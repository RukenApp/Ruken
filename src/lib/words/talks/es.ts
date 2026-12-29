import { countsIn } from "../counts.ts";
import { agoIn } from "../relative-time.ts";
import type { TalkWords } from "./shape.ts";

const counts = countsIn("es");

export const words = {
  title: "Conversaciones", start: "Iniciar una conversación", all: (count: number) => counts(count, { one: "Ver # conversación", other: "Ver las # conversaciones" }),
  count: (count: number) => counts(count, { one: "# conversación", other: "# conversaciones" }),
  sortLabel: "Ordenar conversaciones", stop: "Detener",
  empty: "Aún no hay conversaciones", tip: "Haz una pregunta o comparte un truco.",
  sorts: { busy: "Más activas", newest: "Más nuevas", maker: "Del autor" },
  maker: "Autor", pinned: "Fijada", closed: "Cerrada por el autor",
  closedBy: (name: string) => `${name} cerró esta conversación. No admite más respuestas.`,
  players: (game: string) => `Quienes juegan ${game} pueden responder aquí.`,
  replies: (count: number) => counts(count, { one: "# respuesta", other: "# respuestas" }),
  replying: (name: string) => `Respondiendo a ${name}`,
  more: (count: number, name: string) => counts(count, { one: `Mostrar # respuesta más a ${name}`, other: `Mostrar # respuestas más a ${name}` }),
  started: (when: string) => `empezó ${when}`, last: (when: string) => `última respuesta ${when}`,
  signIn: "Inicia sesión para responder", reply: "Responder", change: "Cambiar", changed: "· editada", remove: "Eliminar",
  name: "Ponle un título a tu conversación", missing: "Primero ponle un título a tu conversación.", body: "Cuenta más",
  bodyPlaceholder: "Haz una pregunta, comparte un truco o un momento divertido.", bodyHint: "Sé amable. Otras personas lo leerán.",
  post: "Publicar", posting: "Publicando", failed: "No se pudo publicar. Inténtalo de nuevo.",
  posted: "Tu conversación está publicada", deleted: "Tu conversación se eliminó", hidden: "Ruken retiró esto.",
  question: "¿De qué trata?", postTalk: "Publicar mi conversación", gone: "Esta conversación ya no está.", none: "Aún no hay respuestas",
  edit: "Cambia tu conversación", save: "Guardar cambios", cancel: "Cancelar", signStart: "Inicia sesión para empezar una conversación",
  playFirst: (game: string) => `Primero juega ${game} para iniciar una conversación.`,
  write: "Escribe una respuesta", changing: "Cambiando tu respuesta", send: "Publicar respuesta", share: "Compartir",
  actionFailed: "No funcionó. Inténtalo de nuevo.",
  ago: agoIn("es", "hace un momento"),
} satisfies TalkWords;
