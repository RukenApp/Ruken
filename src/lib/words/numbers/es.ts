import type { NumbersWords } from "./shape.ts";

/** Numbers in Studio: its cards, and the same rows as a spreadsheet. */
export const words = {
  locale: "es",
  emptyLine: (game: string) => `Cuando la gente juegue ${game}, verás cuántas personas jugaron y si volvieron.`,
  onLast: { "7d": (change: string) => `${change} frente a la semana pasada`, "28d": (change: string) => `${change} frente a los 28 días anteriores`, "12m": (change: string) => `${change} frente al año anterior` },
  ofPlayers: (percent: string) => `${percent} de los jugadores`,
  best: (day: string, people: string, n: number) => `Tu mejor día: ${day}, con ${people} ${n === 1 ? "persona" : "personas"}.`,
  everyDay: "Ver cada día",
  people: (shown: string, n: number) => `${shown} ${n === 1 ? "persona" : "personas"}`,
  since: (day: string) => `Empezamos a contar esto el ${day}.`,
  none: "Aún no hay nada que mostrar.",
  feed: {
    title: "Del feed al juego", lede: "Cuántas veces ocurrió cada paso.",
    shown: "Vio un clip", watched: "Miró 3 segundos", played: "Tocó Jugar", stayed: "Jugó 5 minutos",
    ofWatched: (percent: string) => `${percent} de quienes miraron`, ofPlayed: (percent: string) => `${percent} de quienes tocaron`,
  },
  clips: {
    title: "Tus clips", lede: "Qué clip hace que la gente toque Jugar.", best: "El mejor",
    upright: (n: number) => `Clip vertical ${n}`, wide: (n: number) => `Clip horizontal ${n}`,
    shown: (times: string, n: number) => `Se mostró ${times} ${n === 1 ? "vez" : "veces"}`, shownFew: "Se mostró menos de 10 veces",
    tapped: (percent: string) => `${percent} tocó Jugar`, tappedFew: "Menos de 10 tocaron Jugar",
  },
  alike: (game: string, percent: string) => `En juegos como ${game}, alrededor del ${percent} vuelve al día siguiente.`,
  sources: { title: "De dónde llegaron", feed: "El feed", maker_page: "Tu página", friend: "Enviado por un amigo", search: "Búsqueda", other: "Otro lugar" },
  devices: { title: "En qué jugaron", phone: "Teléfono", computer: "Computadora", tablet: "Tableta" },
  places: { title: "Dónde viven", other: "Otros lugares" },
  money: {
    title: "Dinero", pool: "Tiempo de juego de los miembros", poolLine: "Tu parte del fondo de los miembros",
    rule: "Los extras se cuentan sin las comisiones, el día en que se vendieron. El tiempo de juego se suma cuando se cierra el estado de cuenta del mes. Aquí no se descuenta lo que pagas a los creadores.",
  },
  reviews: {
    title: "Reseñas", score: "Puntuación actual", fresh: "Reseñas nuevas", all: "Todas las reseñas", few: "Hay puntuación a partir de 3 reseñas.",
    moved: { up: (was: string) => `subió desde ${was}`, down: (was: string) => `bajó desde ${was}`, same: "igual que antes" },
  },
  share: (game: string) => `Compartir ${game}`,
  exact: "Las ventas y las reseñas se cuentan una por una.",
  privacy: "Nunca mostramos quién es un jugador. Los números de jugadores se redondean a la decena más cercana, y un grupo de menos de 10 personas no tiene número. Los mismos números están en la CLI de Ruken.",
  sheet: {
    get: "Descargar hoja de cálculo", short: "Hoja de cálculo", making: "Creándola", ready: "Tu hoja de cálculo está lista.", failed: "No se pudo crear la hoja de cálculo.", before: "Puntuación anterior",
    name: (game: string, period: string) => `ruken-${game}-numeros-${period}.csv`,
    columns: { part: "Parte", what: "Qué", number: "Número", unit: "Se cuenta en" },
    since: "Inicio del conteo", alike: "Al día siguiente, en juegos parecidos", all: "Todo", people: "personas", percent: "por ciento", minutes: "minutos", times: "veces", dollars: "dólares estadounidenses",
    percentPlayed: "por ciento que tocó Jugar", middle: "el valor del medio", sold: "vendidos", stars: "estrellas", reviews: "reseñas",
  },
} satisfies NumbersWords;
