import type { PlayerNewsWords } from "./shape.ts";

export const words = {
  locale: "es",
  title: "Correos que enviamos",
  line: (email: string) => `Elige qué enviamos a ${email}. Los correos sobre tu cuenta llegan siempre.`,
  kinds: {
    playtest: { title: "Pruebas", line: "Cuando entras en una" },
    wishlist: { title: "Tu lista de deseos", line: "Cuando sale un juego de ella" },
    follow: { title: "Autores que sigues", line: "Cuando uno publica un juego nuevo" },
  },
  failed: "No se guardó. Revisa tu Wi‑Fi o tus datos e inténtalo de nuevo.",
  count: (on: number) => (on === 0 ? "Desactivados" : on === 1 ? "1 activado" : `${on} activados`),
  stop: {
    title: "¿Dejar de recibir estos correos?",
    player: "No te enviaremos más novedades sobre juegos ni sobre los autores que sigues.",
    maker: "No te escribiremos más sobre tus juegos ni sobre tu estudio.",
    still: "Los códigos y los avisos sobre tu cuenta sí llegan.",
    press: "Dejar de recibir estos correos",
    done: "Ya no te llegarán",
    line: "No te escribiremos más sobre esto.",
    back: "Volver a activar algunos",
  },
  mail: {
    subject: "Noticias de tus juegos en Ruken",
    playtest: (game: string) => `Ya puedes probar ${game} como tester`,
    wishlist: (game: string) => `${game}, de tu lista de deseos, ya se puede jugar`,
    follow: (game: string) => `Nuevo de un autor que sigues: ${game}`,
    hello: "Esto es lo nuevo.",
    change: "Para elegir qué te enviamos por correo:",
    open: (game: string) => `Abrir ${game}`,
    pick: "Elegir qué te enviamos por correo",
    stop: "Dejar de recibir estos correos",
  },
} satisfies PlayerNewsWords;
