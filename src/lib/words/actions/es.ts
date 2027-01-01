import type { ActionWords } from "./shape.ts";

export const words = {
  taste: {
    title: "¿Más así o menos así?",
    genre: "El tipo",
    mood: "El ambiente",
    stopLine: "No volverá a salir en tu feed.",
    gone: "No volverás a ver este juego en tu feed.",
    game: "Este juego",
    maker: "El autor",
    more: "Más",
    less: "Menos",
    report: "Denunciar este juego",
    stop: "No mostrarme más este juego",
    notLearning: "Tu feed no está aprendiendo ahora mismo.",
  },
  followed: {
    empty: { title: "Aún no hay autores", line: "Sigue a un autor y sus juegos aparecerán aquí." },
    end: { title: "Eso es todo de tus autores", line: "Ya viste todos los juegos de los autores que sigues." },
    back: "Volver a Nuevo",
  },
  unfollowed: (name: string) => `Dejaste de seguir a ${name}`,
  /** After a press made as a studio. */
  as: {
    like: (name: string) => `Me gusta como ${name}`,
    save: (name: string) => `Guardado como ${name}`,
    follow: (name: string) => `Sigues como ${name}`,
  },
  wishlist: (game: string) => `Te avisaremos cuando salga ${game}`,
  removed: "Quitado de tu lista de deseos",
  updates: (game: string) => `Las novedades de ${game} llegarán a tu bandeja`,
  stopped: (game: string) => `No recibirás más novedades de ${game}`,
  // Ask us to look again. The card itself is in the shared words.
  lookAgain: {
    asked: "Lo revisaremos otra vez. Te avisaremos en tu bandeja.",
    kept: "Lo revisamos otra vez. Mantenemos nuestra decisión.",
    later: "Hoy nos pediste demasiadas revisiones. Inténtalo de nuevo mañana.",
    gone: "Esto cambió mientras escribías. Abre esta página otra vez para ver cómo está ahora.",
  },
  failed: "No se guardó",
} satisfies ActionWords;
