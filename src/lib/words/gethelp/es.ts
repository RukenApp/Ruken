import type { GetHelpWordsShape } from "./shape.ts";

export const words = {
  locale: "es",
  title: (maker: string) => `Pide ayuda a ${maker}`,
  hint: "Lo ve su equipo. El equipo de Ruken lo ve si alguna de las dos partes lo denuncia. La respuesta llega a tu bandeja.",
  topics: { wont_start: "No arranca", save: "Partida guardada", other: "Otra cosa" },
  happened: "¿Qué pasó?", pick: "Elige de qué se trata", say: "Cuenta qué pasó",
  send: (name: string) => `Enviar a ${name}`, sending: "Enviando", retry: "Reintentar",
  failed: "No se envió. Revisa tu Wi‑Fi o tus datos e inténtalo de nuevo.",
  sent: (maker: string) => `Enviado a ${maker}`, sentHint: "La respuesta llegará a tu bandeja.", done: "Listo",
  /** Under a question that nobody can write in any more. It doesn't say why, as that would tell where the other one lives. */
  shut: "Aquí ya no se pueden enviar más mensajes.",
  thread: {
    title: "Tu pregunta", hint: (maker: string) => `Esto lo ven tú y el equipo de ${maker}. El equipo de Ruken lo ve si alguna de las dos partes lo denuncia.`,
    hidden: "Esta respuesta se retiró.", hiddenMessage: "Este mensaje se retiró.", checking: "Estamos revisando este mensaje.",
    sent: (maker: string) => `${maker} ya lo tiene. Te avisaremos en tu bandeja cuando responda.`,
    add: "Agregar más", waiting: (maker: string) => `${maker} no ha respondido en 2 días.`,
    waitingHint: "Puedes agregar más o buscar en Ayuda.", help: "Ayuda", ask: "Preguntar a Ruken",
    fix: "Ya se arregló", reply: "Responder", report: "Denunciar esta respuesta",
    replyTo: (maker: string) => `Responder a ${maker}`, addTo: "Agregar a tu pregunta",
    write: "Escribe aquí…", failed: "No se envió. Tu texto sigue aquí.",
    fixed: (maker: string) => `Nos alegra que se haya arreglado. Ya avisamos a ${maker}.`,
    reopen: "Todavía necesito ayuda", loadFailed: "Tu pregunta no cargó",
  },
  answer: {
    title: (player: string) => `${player} necesita ayuda`,
    hint: (player: string) => `Esto lo ven ${player} y tu equipo. El equipo de Ruken lo ve si alguna de las dos partes lo denuncia. Tu respuesta va a la bandeja de ${player}.`,
    details: (game: string, topic: string, time: string) => `${game} · ${topic} · ${time}`,
    write: (player: string) => `Escribe a ${player}`, sending: "Enviando…",
    failed: "No se envió. Revisa tu Wi-Fi o tus datos e inténtalo de nuevo.",
    sent: (player: string) => `Ya está en la bandeja de ${player}.`,
    sentHint: (player: string) => `Si ${player} responde, aparecerá en la bandeja del estudio.`,
    back: "Volver a la bandeja del estudio", report: "Denunciar este mensaje",
  },
  report: {
    title: "¿Qué problema tiene?",
    reasons: { hateful: "Es cruel o incita al odio", scam: "Me pide la contraseña o dinero", spam: "Es spam", other: "Otra cosa" },
    note: "Dinos qué pasa (puedes dejarlo vacío)", send: "Enviar denuncia", thanks: "Gracias por avisarnos",
    sent: "Alguien de Ruken lo revisará. Tu pregunta sigue abierta.",
    sentMaker: "Alguien de Ruken lo revisará. Te avisaremos en la bandeja del estudio.",
  },
  /** Under the line that says who sees the chat, while our AI checks messages. `harm` is for when it can't hide a scam: then only the harm is said. */
  checks: {
    all: "Nuestra IA revisa los mensajes para detectar estafas y daños a menores. Puede ocultar un mensaje así, y entonces lo ve el equipo de Ruken.",
    harm: "Nuestra IA revisa los mensajes para detectar daños a menores. Puede ocultar un mensaje así, y entonces lo ve el equipo de Ruken.",
  },
} satisfies GetHelpWordsShape;
