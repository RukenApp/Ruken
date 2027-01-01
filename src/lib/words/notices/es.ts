import { countsIn } from "../counts.ts";
import type { NoticesWords } from "./shape.ts";

const counts = countsIn("es");

export const words = {
  locale: "es",
  title: "De qué te avisamos",
  tile: "Elige qué te enviamos por correo",
  back: "Estudio",
  line: (email: string) =>
    `Todo queda en tu Estudio. Elige qué enviamos también a ${email}. Esto es solo para ti, no para tu equipo.`,
  change: "Cambiar mi correo",
  none: "Primero agrega tu correo. Después podrás elegir qué te enviamos.",
  add: "Agregar mi correo",
  soon: "Por correo, en menos de una hora",
  daily: "Por correo, una vez al día",
  off: "Solo en tu Estudio",
  failed: "No se guardó. Revisa tu Wi‑Fi o tus datos e inténtalo de nuevo.",
  kinds: {
    help: "Un jugador necesita ayuda",
    reports: "Qué decidimos sobre las denuncias",
    checks: "Ruken revisó algo tuyo",
    oks: "Un cambio necesita tu visto bueno",
    playtesters: "Alguien pidió ser tester",
    reviews: "Reseñas nuevas",
    sales: "Ventas",
    team: "Alguien se unió a tu equipo",
    talks: "Conversaciones nuevas",
  },
  mail: {
    subject: "Noticias de tu Estudio de Ruken",
    hello: "Esto es lo nuevo.",
    lines: {
      help: (n: number, game: string) =>
        counts(n, { one: `# jugador necesita ayuda con ${game}.`, other: `# jugadores necesitan ayuda con ${game}.` }),
      reports: (n: number) =>
        counts(n, {
          one: "Hay # respuesta de Ruken sobre una denuncia.",
          other: "Hay # respuestas de Ruken sobre denuncias.",
        }),
      checks: (_n: number, name: string) => `Hay noticias de Ruken sobre ${name}.`,
      oks: (_n: number, game: string) => `Alguien cambió ${game}, y necesita tu visto bueno.`,
      playtesters: (n: number, game: string) =>
        counts(n, {
          one: `# jugador pidió ser tester de ${game}.`,
          other: `# jugadores pidieron ser testers de ${game}.`,
        }),
      reviews: (n: number, game: string) =>
        `${game} tiene ${counts(n, { one: "# reseña nueva", other: "# reseñas nuevas" })}.`,
      sales: (n: number, game: string) => `Vendiste ${counts(n, { one: "# extra", other: "# extras" })} en ${game}.`,
      team: (n: number, studio: string) =>
        counts(n, { one: `# persona se unió a ${studio}.`, other: `# personas se unieron a ${studio}.` }),
      talks: (n: number, game: string) =>
        `${game} tiene ${counts(n, { one: "# conversación nueva", other: "# conversaciones nuevas" })}.`,
    },
    change: "Para elegir qué te enviamos por correo:",
    look: "Ver",
    pick: "Elegir qué te enviamos por correo",
    stop: "Dejar de recibir estos correos",
  },
  cli: {
    noEmail: "Primero agrega un correo en los Ajustes de ruken.io.",
    young: "Esto es para personas de 18 años o más.",
    missing: "No encontramos eso.",
    pick: "Di cuál, y si lo activas o lo desactivas.",
  },
} satisfies NoticesWords;
