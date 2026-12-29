import type { HelpChatWordsShape } from "./shape.ts";

// The help chat (Slice 11b), as inbox.html#ruken.gen and site.html#help draw it.
export const words = {
  locale: "es",
  title: "Pregunta a Ruken",
  lede: "Primero responde el asistente de Ruken, una IA. Si lo necesitas, sigue una persona de Ruken.",
  first: "¿Con qué necesitas ayuda?", write: "Escribe aquí…",
  back: "Responder a Ruken", more: "Agregar más", reply: "Responder",
  send: "Enviar a Ruken", sending: "Enviando", retry: "Reintentar",
  notSent: "No se envió. Tu texto sigue aquí.", notDone: "No se pudo completar. Revisa tu Wi-Fi o tus datos e inténtalo de nuevo.",
  many: "Son muchos mensajes para un solo día. Puedes volver a escribir mañana.",
  you: "Tú", helper: "Asistente de Ruken", ai: "IA", thinking: "El asistente está escribiendo", person: (name: string | null) => name ? `${name}, de Ruken` : "Una persona de Ruken",
  from: (title: string) => `Leer más: ${title}`,
  /** What the helper says when the pages don't have it. */
  unknown: "Eso no lo sé. ¿Me cuentas un poco más? O toca Todavía necesito ayuda y te responderá una persona de Ruken.",
  failed: "El asistente no pudo responder", check: "Revisa tu Wi-Fi o tus datos e inténtalo de nuevo.", loadFailed: "Tu chat no cargó",
  waits: "Una persona de Ruken ya tiene tu pregunta. Responderá aquí, y te avisaremos en tu bandeja.",
  has: (name: string) => `${name} ya la tiene. Te avisaremos en tu bandeja cuando responda.`,
  fix: "Ya se arregló", still: "Todavía necesito ayuda", fixed: "Nos alegra que se haya arreglado. Gracias por avisarnos.",
  closed: "Este chat terminó.", another: "Preguntar otra cosa",
  report: "Denunciar esta respuesta", reported: "Alguien de Ruken lo revisará. Tu pregunta sigue abierta.",
  /** In the inbox. */
  answered: (name: string | null) => `${name ? `${name}, de Ruken,` : "Una persona de Ruken"} respondió tu pregunta`, about: (question: string) => `Pregunta a Ruken · “${question}”`,
} satisfies HelpChatWordsShape;
