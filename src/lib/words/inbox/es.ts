import { countsIn } from "../counts.ts";
import type { InboxWordsShape } from "./shape.ts";

const counts = countsIn("es");

/** `thing` with its article, as its gender changes no other word here. */
const decision = (thing: string) => ({
  taken_down: `Retiramos ${thing} que denunciaste. Gracias.`,
  left_up: `Dejamos ${thing} que denunciaste donde está. No incumple nuestras reglas. Gracias por avisarnos.`,
});

/** One country's help line. */
const help = (how: string, danger: string, call: string, text?: string) => ({
  line: `No tienes que cargar con esto en soledad. Puedes hablar con una persona capacitada ahora mismo, ${how}. Si estás en peligro ahora mismo, llama al ${danger}.`,
  call: `Llamar al ${call}`,
  callTo: call.replaceAll(" ", ""),
  text: text && `Enviar un SMS al ${text}`,
  textTo: text?.replaceAll(" ", ""),
});

export const words = {
  locale: "es",
  title: "Bandeja",
  alerts: "Avisos",
  everything: "Todo",
  answers: "Respuestas",
  games: "Juegos",
  new: "Nuevo",
  earlier: "Anterior",
  more: "Mostrar más",
  loading: "Cargando",
  retry: "Reintentar",
  shown: (n: number) => counts(n, { one: "Se muestra # aviso", other: "Se muestran # avisos" }),
  empty: "Aún no hay nada aquí",
  emptyHint: "Cuando un juego que sigues tenga noticias, o Ruken tenga algo que decirte, aparecerá aquí.",
  noAnswers: "Aún no hay respuestas",
  noGames: "Aún no hay noticias de juegos",
  failed: "Tu bandeja no cargó",
  check: "Revisa tu Wi-Fi o tus datos e inténtalo de nuevo.",
  signedOut: "Tu bandeja",
  signInHint: "Inicia sesión para ver noticias de los juegos que sigues.",
  signIn: "Iniciar sesión",
  makeAccount: "Crear una cuenta",
  parentAgreed: "Tu madre o padre dijo que sí",
  learns: "Ahora tu feed aprende qué juegos te gustan.",
  parentDeclined: "Tu madre o padre dijo que no",
  same: "Sigues viendo los mismos juegos que todo el mundo. Puedes pedirlo otra vez desde Tu feed, en tu página.",
  talkReply: (name: string) => `${name} te respondió en una conversación`,
  talk: (game: string, title: string) => `${game} · “${title}”`,
  helpAnswer: (maker: string) => `${maker} respondió tu pregunta`,
  reviewAnswer: (maker: string) => `${maker} respondió a tu reseña`,
  review: (game: string, n: number) =>
    `${game} · ${counts(n, { one: "tu reseña de # estrella", other: "tu reseña de # estrellas" })}`,
  playtest: (game: string) => `Ya puedes probar ${game} como tester`,
  accepted: (maker: string) => `${maker} dijo que sí.`,
  invited: (maker: string) => `${maker} te invitó.`,
  out: (game: string) => `Ya salió ${game}`,
  wished: "Estaba en tu lista de deseos.",
  likedReview: (name: string, n: number) =>
    n === 1 ? `A ${name} le gustó tu reseña` : counts(n, { other: "A # personas les gustó tu reseña" }),
  likedTalk: (name: string, n: number) =>
    n === 1 ? `A ${name} le gustó tu conversación` : counts(n, { other: "A # personas les gustó tu conversación" }),
  likedAnswer: (name: string, n: number) =>
    n === 1 ? `A ${name} le gustó tu respuesta` : counts(n, { other: "A # personas les gustó tu respuesta" }),
  update: (game: string) => `${game} tiene una novedad`,
  follower: (name: string) => `${name} empezó a seguirte`,
  page: (handle: string) => `ruken.io/@${handle}`,
  shared: (name: string) => `${name} te envió una conversación`,
  report: "Revisamos tu denuncia",
  outcomes: {
    game: decision("el juego"),
    review: decision("la reseña"),
    talk: decision("la conversación"),
    answer: decision("la respuesta"),
    reply: decision("la respuesta"),
    help_answer: decision("la respuesta"),
  },
  // What a person at Ruken sends someone who may want to hurt themselves (AI moderation spec, section 20). Staff read it before they send it.
  care: {
    title: "Un mensaje de las personas de Ruken",
    lines: [
      "Hola. Leímos lo que escribiste, y nos alegra que lo hayas dicho. Nadie te va a castigar por lo que nos contaste.",
    ],
    /** Who to call, by country. Someone whose country has none here gets the first. Each number was read on its own site on 2026-12-27, and how to reach 988 in Spanish on 2026-12-29. */
    help: {
      US: help(
        "gratis, de día o de noche: llama al 988 y presiona 2, o envía AYUDA por SMS al 988",
        "911",
        "988",
        "988",
      ),
      AU: help(
        "de día o de noche: llama a Lifeline al 13 11 14, o envía un SMS al 0477 13 11 14",
        "000",
        "13 11 14",
        "0477 13 11 14",
      ),
      NZ: help("gratis, de día o de noche: llama o envía un SMS al 1737", "111", "1737", "1737"),
      JP: help(
        "gratis: llama al 0120-279-338, o al 0120-279-226 desde Fukushima. En japonés atienden de día y de noche. Para pedir español, presiona 2 entre las 10 de la mañana y las 10 de la noche",
        "119",
        "0120-279-338",
      ),
    },
    canada:
      "Si eres joven, también puedes llamar a Kids Help Phone al 1-800-668-6868, o enviar CONNECT por SMS al 686868.",
    more: [
      "Si puedes, cuéntaselo a tu madre, a tu padre o a otra persona adulta de confianza.",
      "Este mensaje es de las personas que trabajan en Ruken. Aquí no podemos leer una respuesta, así que, por favor, llama o envía un SMS a uno de los números de arriba.",
    ],
    /** The last of those where the line takes calls alone. */
    callOnly:
      "Este mensaje es de las personas que trabajan en Ruken. Aquí no podemos leer una respuesta, así que, por favor, llama al número de arriba.",
  },
  refund: (price: string) => `Te estamos devolviendo ${price}`,
  refundLine: "Vuelven a la forma de pago que usaste.",
  // What Ruken decided about them. The keys are the database's ModerationNoticeKind. `whys` is for what isn't on
  // their page: the profile words say why a page, a picture or a link went.
  told: {
    page_report_left_up: "Revisamos una página que denunciaste",
    page_report_taken_down: "Revisamos una página que denunciaste",
    page_taken_down: "Ruken retiró tu página",
    page_back: "Tu página está de vuelta",
    picture_refused: "No pudimos usar tu imagen nueva",
    picture_back: "Tu imagen nueva ya se ve",
    link_refused: "No pudimos usar uno de tus enlaces",
    link_back: "Tu enlace ya se ve",
    post_hidden: "Ocultamos algo tuyo hasta que lo vea una persona",
    post_back: "Está de vuelta",
    message_taken_down: "Retiramos algo que escribiste",
    strike: "Recibiste una advertencia",
    hold: "Tu cuenta se puso en pausa",
    hold_lifted: "Tu cuenta está de vuelta",
    appeal_changed: "Lo revisamos otra vez y cambiamos nuestra decisión",
    appeal_kept: "Lo revisamos otra vez",
  },
  toldBanner: { picture_refused: "No pudimos usar tu portada nueva", picture_back: "Tu portada nueva ya se ve" },
  toldOther: "Hay noticias de Ruken",
  toldMore: {
    page_report_left_up: "No incumple nuestras reglas. Gracias por avisarnos.",
    page_report_taken_down: "Ya la retiramos. Gracias.",
    appeal_kept: "Mantenemos nuestra decisión.",
    picture_refused: "Puedes elegir otra.",
  },
  // A picture's file goes when it is refused, so a changed call can't put it up by itself.
  pickAgain: "Puedes usar esa imagen. Elígela otra vez.",
  why: (reason: string) => `Motivo: ${reason}`,
  whys: {
    sexual: "contenido sexual.",
    hateful: "crueldad o incitación al odio.",
    copied: "copiar a otra persona.",
    scam: "una estafa o un enlace malo.",
    spam: "spam.",
    harassment: "acosar a alguien.",
    child_safety: "algo que no permitimos.",
    fraud: "fraude.",
    threats: "amenazas.",
    not_for_kids: "no es apto para niños.",
    private_info: "datos privados de alguien.",
    other: "algo que no permitimos.",
  },
  pings: {
    title: "De qué te avisa la campana",
    hint: "Todo aparece en tu bandeja. Elige de qué te avisa la campana.",
    answers: "Respuestas para ti",
    answersHint: "A tus reseñas, conversaciones y preguntas",
    playtests: "Invitaciones para ser tester",
    playtestsHint: "Cuando un autor te deja entrar",
    wishlist: "Salen juegos de tu lista de deseos",
    updates: "Novedades de juegos que sigues",
    updatesHint: "Versiones nuevas y noticias",
    likes: "Me gusta y seguidores nuevos",
    followers: "Seguidores nuevos",
    failed: "No se guardó. Inténtalo de nuevo.",
  },
} satisfies InboxWordsShape;
