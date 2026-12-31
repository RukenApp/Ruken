import { countsIn } from "../counts.ts";
import type { MakerPagesWordsShape } from "./shape.ts";

// How we choose, For makers and How makers are paid (docs/mockups/player/public.html). Each sentence is true today: section 7 of the public
// pages spec says what each waits for. Every `person` and `ai` pair is one thing said two ways, and check.ts picks.
const counts = countsIn("es");
const obvious = "rechaza solo lo evidente, como un juego que no arranca o que tiene anuncios.";
const restPlayed = "Una persona juega todo lo demás";
const asks = "¿Es divertido? ¿Funciona? ¿Es el juego que se ve en su página?";

const sent = {
  title: "El autor lo envía",
  detail: "Con clips que muestran cómo se juega y respuestas sobre lo que contiene.",
};
const decided = [
  { title: "Se publica o se devuelve", detail: "Si se devuelve, el autor recibe una nota que explica por qué." },
  {
    title: "También revisamos cada cambio",
    detail: "Los jugadores siguen con la versión anterior mientras el autor espera.",
  },
] as const;

const extrasToday = "Los extras aún no están disponibles.";
const paysToday = "Todavía nadie paga: Ruken es gratis hasta el lanzamiento.";
const feesFirst = "Antes se descuentan los impuestos y las comisiones de pago.";
const ownGames = "Los juegos propios de Ruken no toman nada del fondo de los autores.";

export const words = {
  looks: {
    person: "Una persona juega cada juego que entra. Ningún juego se publica sin eso.",
    ai: `Nuestra IA mira primero y ${obvious} ${restPlayed}.`,
  },
  /** Stands in for a game's name in the notes makers get. */
  yourGame: "Tu juego",
  choose: {
    title: "Cómo elegimos - Ruken",
    description: "Cómo entra un juego en Ruken y por qué algunos se devuelven.",
    headline: "Nada entra hasta que una persona lo juega.",
    intro: "Ruken es exigente. No todos los juegos entran. Entrar significa algo.",
    see: "Ver los juegos",
    send: "Envía tu juego",
    path: "Qué pasa con un juego",
    steps: {
      person: [sent, { title: "Una persona lo juega", detail: `Ningún juego entra sin eso. ${asks}` }, ...decided],
      ai: [
        sent,
        { title: "Nuestra IA mira primero", detail: `Y ${obvious}` },
        { title: restPlayed, detail: asks },
        ...decided,
      ],
    },
    getsIn: "Qué hace que un juego entre",
    reasons: [
      "Es divertido. Quisimos jugar otra vez.",
      "Arranca y sigue funcionando.",
      "Es un juego, y es el que viste en su página.",
      "Funciona con un control.",
      "Su nombre, sus textos y sus imágenes son propios.",
      "La edad que indica es correcta.",
      "No tiene pornografía, apuestas ni anuncios.",
    ],
    sentBack: "Qué hace que se devuelva",
    notes: "Estas son las notas que reciben los autores, palabra por palabra.",
    notYet: "Cuando aún no es lo bastante bueno",
    example: "En el primer minuto no pasa nada, así que empieza con el primer salto.",
    exampleNote: "La parte subrayada es un ejemplo. La escribe la persona que jugó el juego.",
    again: "Que te lo devuelvan no es el final",
    fix: "La nota dice qué arreglar. Arréglalo y envíalo otra vez.",
    tools: "No importa cómo se hizo",
    anyTools:
      "Los autores pueden usar las herramientas que quieran, también IA. Juzgamos el juego, no cómo se hizo. Y nadie puede pagar para que un juego suba en el feed.",
    close: "Mira los que entraron.",
  },
  makers: {
    title: "Para autores - Ruken",
    description: "Pon tu juego en Ruken. Una persona juega cada juego antes de publicarlo.",
    headline: "Tu juego, junto a otros buenos.",
    intro:
      "Ruken es exigente. Una persona juega cada juego antes de publicarlo, así que el tuyo está junto a otros buenos.",
    send: "Envía tu juego",
    guide: "Leer la guía para autores",
    decides: "Una persona decide qué entra.",
    note: "Si hay algo que arreglar, recibes una nota que dice qué.",
    noteTitle: "Una nota que reciben los autores",
    choose: "Cómo elegimos",
    tools: "¿Hecho con IA? Adelante. ¿Basura? Aquí no.",
    anyTools:
      "Usa las herramientas que quieras. Juzgamos el juego, no cómo se hizo. Si funciona en un navegador, puedes enviarlo.",
    engines: ["Three.js", "PixiJS", "Godot", "Unity", "Unreal", "GameMaker", "Bevy"],
    yours: "El juego sigue siendo tuyo.",
    keep: "Sin exclusividad. Puedes tenerlo también en itch.io o en cualquier otro sitio. Puedes quitarlo de Ruken cuando quieras.",
    find: "Los jugadores lo encuentran.",
    feed: "Los juegos nuevos van cerca del principio para que se vean. Los buenos suben porque la gente los juega. Nadie puede pagar para que un juego suba en el feed.",
    computer:
      "El feed de Ruken en una computadora: el clip de Floor Fifty llena la pantalla, con su nombre y un botón Jugar",
    phone: "El feed de Ruken en un teléfono: el clip vertical de Floor Fifty, con su nombre y un botón Jugar",
    pictures:
      "El feed, en una computadora y en un teléfono. Tu clip llena la pantalla y Jugar está ahí mismo. Cualquiera puede mirar sin iniciar sesión.",
    paid: "Dos formas de cobrar.",
    ways: [
      `Te quedas con el 70% de cada extra que vendes. ${extrasToday}`,
      `La mitad de cada membresía va a los autores, según cuánto tiempo juega la gente. ${paysToday}`,
    ],
    fees: `${feesFirst} ${ownGames}`,
    /** The owner's own line (2026-12-12), only where makers have links that bring them fans. */
    fan: "Trae a un fan y, durante sus primeros 12 meses, la mitad de la parte que va a los autores es tuya, juegue lo que juegue.",
    seePaid: "Ver cómo cobran los autores",
    how: "Cómo enviar un juego",
    join: { title: "Únete a Ruken", detail: "Con tu número de teléfono o tu correo. Es gratis." },
    add: {
      title: "Agrega tu juego",
      detail:
        "Abre Estudio y agrega los archivos de tu juego: un .zip desde tu computadora o tu proyecto en GitHub. Agrega clips que muestren cómo se juega.",
    },
    try: { title: "Pruébalo y envíalo", detail: "Primero juégalo tú en Ruken. Luego presiona Enviar a revisión." },
    /** The sentence from `looks` comes before this one. */
    wait: { title: "Espera la respuesta", detail: "Estudio muestra el próximo día de decisiones." },
    out: {
      title: "Los jugadores lo encuentran",
      detail: "Tu clip entra en el feed y tu juego tiene su propio enlace para compartir.",
    },
    close: "¿Hiciste un juego?",
  },
  /** The amounts beside each example are worked out in features/pages/makerpages/money.ts. */
  paid: {
    title: "Cómo cobran los autores - Ruken",
    description: "Cómo y cuándo cobran los autores en Ruken, con ejemplos.",
    headline: "El pago a los autores, a la vista.",
    intro: `${paysToday} Desde el lanzamiento, te quedas con el 70% de cada extra que vendes, y la mitad de cada membresía va a los autores, según cuánto tiempo juega la gente. ${feesFirst}`,
    extra: {
      title: "Cuando alguien compra un extra",
      line: "Recibes el 70% de lo que queda después de impuestos y comisiones de pago.",
      today: extrasToday,
      example: "Un ejemplo: quedan US$10 después de impuestos y comisiones de pago",
      parts: ["Tú, como autor", "Ruken"],
    },
    membership: {
      title: "Cuando alguien paga una membresía",
      line: "La mitad va al fondo de los autores. La otra mitad mantiene Ruken en marcha.",
      today: "Las membresías empiezan con el lanzamiento.",
      example: "Un ejemplo: US$10 de membresías, después de impuestos y comisiones de pago",
      parts: ["El fondo de los autores", "Ruken"],
    },
    member: {
      title: "A dónde va la parte de un miembro",
      line: "A los juegos que jugó ese mes, según cuánto tiempo jugó cada uno.",
      example: "Un ejemplo: US$5 en el fondo de un miembro que jugó 10 horas",
      games: ["Juego A", "Juego B", "Juego C"],
      played: (game: string, hours: number) =>
        `${game}, ${counts(hours, { one: "# hora jugada", other: "# horas jugadas" })}`,
      own: ownGames,
    },
    when: {
      title: "Cuándo cobras",
      line: "Desde el lanzamiento, todos los meses.",
      days: [
        { day: "Termina el mes", detail: "Sumamos lo que ganaron tus juegos." },
        { day: "El día 10", detail: "Tu estado de cuenta queda cerrado." },
        { day: "El día 15", detail: "Cobras, si ya se te deben US$25." },
      ],
    },
    asked: "Preguntas",
    questions: [
      { ask: "¿Hay dinero en el fondo ahora?", answer: `No. ${paysToday} Así funcionará desde el lanzamiento.` },
      {
        ask: "¿Los juegos propios de Ruken se llevan una parte?",
        answer: `No. ${ownGames} Los demás autores se lo reparten todo.`,
      },
      {
        ask: "¿Los jugadores pueden pedir reembolsos de los extras?",
        answer: "No. Los extras no se reembolsan, así que deben funcionar como dices.",
      },
      { ask: "¿Puedo pagar para que me vean más?", answer: "No. Nadie puede pagar para que un juego suba en el feed." },
    ],
    close: "Todo está por escrito.",
    closeLine: "Cómo cobran los autores está escrito para que cualquiera lo lea. Sin fórmulas secretas.",
    agreement: "Leer el acuerdo de autor",
  },
} satisfies MakerPagesWordsShape;
