import type { TryWords } from "./shape.ts";

// The words of a game's try link (Slice 4b, studio.html#preview and game.html#soon.trylink): its page, the bar while someone tries,
// and what everyone else who opens the link sees.
export const words = {
  title: "Primero pruébalo",
  back: (game: string) => `Volver a ${game}`,
  lede: (game: string) => `Juega ${game} igual que lo harán los jugadores, en cualquier teléfono o computadora.`,
  team: "Solo tú y tus testers pueden abrir este enlace.",
  you: "Solo tú puedes abrir este enlace.",
  /** The same two for a studio's game. */
  owners: {
    team: "Solo tú, los demás Titulares y tus testers pueden abrir este enlace.",
    you: "Solo tú y los demás Titulares pueden abrir este enlace.",
  },
  days: "Funciona durante 7 días.",
  stopped: "Este enlace dejó de funcionar",
  renew: "Los enlaces para probar funcionan durante 7 días. Crea uno nuevo para compartirlo.",
  make: "Crear otro enlace",
  failed: "No funcionó. Inténtalo de nuevo.",
  copy: "Copiar",
  play: "Jugarlo aquí",
  point: "Apunta aquí con la cámara de tu teléfono",
  opens: "El juego se abre en tu teléfono.",
  code: (game: string) => `Código QR que abre ${game} en tu teléfono`,
  /** The bar under the game. */
  bar: "Esto es una prueba. Lo que consigas o compres aquí no se guarda.",
  /** The way there from Check it, then send, and from a game's home. */
  phone: "Probarlo en un teléfono",
  hint: "Juégalo en un teléfono antes que los jugadores",
  only: "Por ahora solo pueden jugarlo los testers",
  soon: (game: string) => `${game} aún no ha salido.`,
  ask: (maker: string) => `Puedes pedirle a ${maker} que te deje probarlo como tester.`,
  /** Under Made with, where a game's files are chosen. */
  guide: "Guía corta",
  askUs: "¿Tienes dudas? Pregúntanos",
  asking: "Pedir ser tester",
  see: "Ver el juego",
  old: "Los enlaces para probar funcionan durante 7 días. Pide uno nuevo a quien te lo envió.",
  find: "Buscar un juego",
} satisfies TryWords;
