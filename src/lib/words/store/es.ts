import { countsIn } from "../counts.ts";
import type { StoreWords } from "./shape.ts";

// Every word a player reads about extras, and about their own membership in Settings (Slice 9). The makers' are in ../selling.
// The buy card's own words are `buy` in ../paying. Prices, days and percents come in already written for the person's language.
const counts = countsIn("es");
const retry = "Reintentar";
const connection = "Revisa tu Wi-Fi o tus datos e inténtalo de nuevo.";
const failed = `No se pudo completar. ${connection}`;
const unsure = `No pudimos saber si se completó. ${connection}`;
const back = "Volver a la tienda";
const keeps = "Todo lo que compraste sigue siendo tuyo.";

export const words = {
  title: "Tienda",
  pass: "Pase de temporada",
  extra: "Extra",
  tile: {
    from: (maker: string) => `Extras de ${maker}`,
    all: (count: number) => counts(count, { one: "Ver # extra", other: "Ver los # extras" }),
    none: "Aún no hay extras",
    noneLine: (maker: string) => `${maker} no ha agregado ninguno.`,
  },
  buy: (price: string) => `Comprar · ${price}`,
  buyPass: (name: string, price: string) => `Comprar ${name} · ${price}`,
  owned: "Ya lo tienes",
  until: (day: string) => `Hasta el ${day}`,
  over: "Esta temporada terminó. Quienes lo compraron conservan todos los niveles.",
  page: {
    more: "Más extras",
    once: "Paga una sola vez. Nunca se renueva y es tuyo para siempre.",
    noRefunds: "Los extras no se reembolsan, así que míralo bien antes de comprar.",
    failed: "La tienda no cargó",
    failedLine: connection,
    retry,
  },
  paused: "Las compras están en pausa por un rato.",
  // What the buy card says besides its own words.
  card: {
    opened: (game: string) => `Esto lo abrió ${game}.`,
    noRefund: "Esto no se puede reembolsar.",
    back,
    unsure: "No pudimos saber si el pago se completó. Comprueba otra vez para terminarlo: no pagarás dos veces.",
    check: "Comprobar otra vez",
    checking: "Comprobando",
    askHelp: "Algo salió mal con este pago. Pregunta en Ayuda.",
    changed: "Este extra cambió desde que lo abriste. Revísalo antes de pagar.",
    gone: "Esto ya no está en la tienda.",
    older: "Este extra cambió después de que empezaste a pagar. Pagas el precio de ese momento.",
    test: "Esto es una prueba. Nadie paga.",
    signIn: (name: string) =>
      `Así ${name} se queda en tu cuenta. Después de iniciar sesión, vuelves directo a la compra.`,
    // Over a game, joining first.
    join: (game: string) => `Tienes que unirte a Ruken para comprar esto. Al unirte se cierra ${game}.`,
    stay: "Seguir en el juego",
    // Until real payments are in, a test card and a test wallet stand where Coinflow's own form will be.
    testCard: "Elige una tarjeta de prueba",
    works: "Una tarjeta que funciona",
    turnedDown: "Una tarjeta rechazada",
    walletYes: "Aceptar",
    walletNo: "Rechazar",
  },
  // The paused card in a game.
  playing: {
    extras: "Extras",
    failed: "Los extras no cargaron",
    failedLine: connection,
    retry,
    keep: "Seguir jugando",
    whole: "Toda la tienda",
    back: "Volver a Extras",
  },
  // The small note over a game.
  note: {
    bought: (name: string) => `Ya tienes ${name}`,
    achievement: "Logro",
    have: (percent: string) => `Lo tiene el ${percent} de los jugadores`,
    few: "Lo tienen menos de 10 jugadores",
    fresh: "Nuevo",
    freshLine: "Juego nuevo, aún sin números",
    test: "Solo es una prueba. No se guarda nada.",
  },
  own: {
    count: (extras: number) => counts(extras, { one: "# extra", other: "# extras" }),
    none: "Aún ninguno",
    bought: (day: string) => `Comprado el ${day}`,
    play: "Jugar",
    gone: (game: string) => `${game}, ya no está en Ruken`,
    everywhere: "Tuyo en cada teléfono, tableta y computadora donde inicies sesión.",
    older: "Algunas cosas que tienes son para cuando seas mayor.",
  },
  membership: {
    title: "Membresía",
    member: "Eres miembro",
    cancelled: "Cancelada",
    not: "No eres miembro",
    // Beside Membership in Settings, only while it is true.
    now: "Gratis por ahora",
    free: "Gratis hasta el lanzamiento",
    freeLine: "Después del lanzamiento cuesta US$9.99 al mes. No se cobra nada a menos que digas que sí.",
    paid: (price: string) => `${price} al mes`,
    next: (day: string) => `Próximo pago: ${day}`,
    until: (day: string) => `Eres miembro hasta el ${day}`,
    untilLine: `No se cobra nada más. ${keeps}`,
    none: "Únete a Ruken para jugar",
    join: "Unirme a Ruken",
    again: "Volver a unirme",
    cancel: {
      go: "Cancelar membresía",
      ask: "¿Cancelar tu membresía?",
      keep: "Conservar mi membresía",
      sending: "Cancelando",
      failed,
      unsure,
      paid: (day: string) => `Sigues siendo miembro hasta el ${day}, y no se cobra nada más.`,
      paidLine: `${keeps} Vuelve a unirte cuando quieras.`,
      free: `Tu membresía termina ahora. ${keeps} Vuelve a unirte cuando quieras.`,
    },
    refund: {
      go: "Pedir mi dinero de vuelta",
      ask: (price: string) => `¿Pedir la devolución de los ${price} de este mes?`,
      line: "Vuelve a la forma de pago que usaste, y tu membresía termina ahora. Los extras y los pases de temporada siguen siendo tuyos y no se reembolsan.",
      // Two payments for the same days, and only one goes back.
      lineStays:
        "Vuelve a la forma de pago que usaste. Otro pago cubre estos días, así que sigues siendo miembro. Los extras y los pases de temporada no se reembolsan.",
      yes: (price: string) => `Recuperar mis ${price}`,
      sending: "Enviando",
      failed,
      unsure,
      back: "Atrás",
      started: "Ya empezó un reembolso, y aún no ha terminado.",
      // The provider said no. Trying again starts a new one.
      refused: "No se pudo devolver tu dinero, así que no cambió nada. Inténtalo más tarde o pregunta en Ayuda.",
      title: "Dinero devuelto",
      done: (price: string) => `Te estamos devolviendo ${price}`,
      doneLine: `Tu membresía terminó. ${keeps}`,
      stays: "Otro pago cubre estos días, así que sigues siendo miembro.",
      only: "Solo se reembolsa la membresía. Los extras y los pases de temporada, no.",
    },
  },
} satisfies StoreWords;
