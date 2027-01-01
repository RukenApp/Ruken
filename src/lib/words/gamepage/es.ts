import { countsIn } from "../counts.ts";
import { agoIn } from "../relative-time.ts";
import type { GamePageWords } from "./shape.ts";

const counts = countsIn("es");

export const words = {
  translated: { from: "Traducido del inglés", original: "Ver original", again: "Ver traducción" },
  gameReport: {
    title: "Denunciar este juego",
    signedOut: "Inicia sesión para denunciar un juego.",
    own: "No puedes denunciar tu propio juego.",
    limited: "Enviaste demasiadas denuncias. Inténtalo más tarde.",
    failed: "No recibimos tu denuncia. Inténtalo de nuevo.",
    saved: "Denunciaste este juego.",
    change: "Guardar cambios",
    withdraw: "Retirar mi denuncia",
    kept: "No pudimos retirar tu denuncia. Inténtalo de nuevo.",
    note: "Cuéntanos más (si quieres)",
    thanks: "Gracias.",
    soon: "Le echaremos un vistazo.",
  },
  playtestNotes: {
    ask: "Pedir ser tester",
    asked: "Pediste ser tester",
    tell: "Te avisaremos si te eligen.",
    stop: "Retirar mi solicitud",
    question: "¿Retirar tu solicitud de tester?",
    keep: "Mantenerla",
    again: (maker: string) => `${maker} dejará de verla. Puedes volver a pedirlo más adelante.`,
    picked: "Ya estás en la prueba",
    free: "Gratis hasta que abra Ruken.",
    early: (maker: string) => `${maker} te eligió. Juégalo antes que nadie.`,
    leave: "Salir de la prueba",
    leaving: "¿Salir de la prueba?",
    stay: "Quedarme",
    later: (name: string) => `Podrás jugar ${name} de todos modos cuando salga.`,
    declined: "Esta vez no",
    other: (maker: string) => `${maker} eligió a otros testers. Podrás jugar cuando salga.`,
    soon: (day: string) => `Sale el ${day}`,
  },
  help: (maker: string) => `Pedir ayuda a ${maker}`,
  bell: (game: string) => `Recibir novedades de ${game}`,
  unreposted: "Repost quitado",
  comesOut: (date: string, time: string) => `Sale el ${date}, ${time}`,
  today: (time: string, hours: number, minutes: number) =>
    `Sale hoy, ${time} · en ` +
    [
      hours && counts(hours, { one: "# hora", other: "# horas" }),
      (minutes || !hours) && counts(minutes, { one: "# minuto", other: "# minutos" }),
    ]
      .filter(Boolean)
      .join(" y "),
  also: "Además",
  needsPad: "Necesitas un control para jugarlo aquí.",
  under: (size: string) => `Menos de ${size}`,
  updated: (when: string) => `Actualizado ${when}`,
  ago: agoIn("es", "hace un momento"),
  comes: "Sale en",
  played: "personas jugaron",
  noDownload: "Sin descargas",
  own: { title: "Este juego es tuyo", line: "Ves lo mismo que los jugadores.", edit: "Editar en Estudio" },
  retired: "Retirado",
  few: "Menos de 10 lo tienen",
  outNow: "¡Ya salió! Estaba en tu lista de deseos.",
  report: {
    review: "Denunciar esta reseña",
    answer: "Denunciar esta respuesta",
    talk: "Denunciar esta conversación",
    reply: "Denunciar esta respuesta",
    change: "Guardar cambios",
    withdraw: "Retirar mi denuncia",
    reasons: {
      not_for_kids: "No es apto para niños",
      hateful: "Es cruel o incita al odio",
      scam: "Es una estafa o pide contraseñas",
      private_info: "Comparte datos privados de alguien",
    },
  },
} satisfies GamePageWords;
