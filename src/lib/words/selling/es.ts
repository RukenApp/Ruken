import { countsIn } from "../counts.ts";
import type { SellingWords } from "./shape.ts";

// Every word a maker reads about extras, achievements and the Ruken kit, and the words of the check on them (Slice 9). The
// players' are in ../store. Prices, days and percents come in already written for the person's language.
const counts = countsIn("es");
const connection = "Revisa tu Wi-Fi o tus datos e inténtalo de nuevo.";
const change = "Cambiar";
const checked = "Los cambios se revisan antes de que los jugadores los vean.";
const send = "Enviar a revisión";
const asked = "Te avisaremos en la bandeja del estudio cuando esté revisado.";
const letters = (used: number, most: number) => `${used} de ${most} letras.`;
const step = (now: number, all: number) => `Pregunta ${now} de ${all}`;
const waiting = (n: number) => n ? ` · ${n} esperando revisión` : "";

export const words = {
  copy: "Copiar", change, connection, back: "Atrás", next: "Siguiente", later: "Terminar después", send, letters, step,
  failed: "No funcionó. Inténtalo de nuevo.", missing: "No encontramos esto.", wait: "Espera un minuto e inténtalo de nuevo.",
  state: {
    draft: "Sin terminar", waiting: "Esperando revisión", sent_back: "Devuelto", live: "Publicado", retired: "Retirado",
    in_store: "En la tienda", over: "Temporada terminada", off: "Fuera de la tienda",
  },
  goOn: (question: number) => `sigue desde la pregunta ${question}`,
  store: {
    title: "Tienda", add: "Agregar un extra",
    line: (game: string) => `Cosas que los jugadores pueden comprar para ${game}. Puedes sacar cualquiera de la tienda cuando quieras; quienes lo compraron lo conservan.`,
    empty: "Aún no hay nada en la tienda", emptyLine: "Vende niveles extra, un modo nuevo o un pase de temporada. Los jugadores compran una vez y lo conservan.",
    tile: (selling: number, waits: number) => `${selling} en la tienda${waiting(waits)}`,
    noRefunds: "Los jugadores no reciben reembolsos por los extras, así que revisamos cada uno antes de que entre en la tienda.",
    notOpen: "Los jugadores verán tu tienda cuando se abran las compras.", ruken: "Tu tienda está desactivada mientras revisamos denuncias.",
    gameOff: "Tu juego está fuera de Ruken, así que su tienda también. Primero vuelve a poner el juego.",
    failed: "Tu tienda no cargó", sold: (count: string, n: number) => `${count} ${n === 1 ? "vendido" : "vendidos"}`, yours: (amount: string) => `${amount} para ti después de comisiones`, fresh: "nuevo", unnamed: "Aún sin nombre", full: "Un juego puede tener 20 extras.",
    until: (day: string) => `hasta el ${day}`,
  },
  kinds: {
    keep: { name: "Algo para conservar", line: "Niveles, un modo, sombreros. Se compra una vez y es suyo para siempre." },
    pass: { name: "Un pase de temporada", line: "Todo lo que agregues hasta el día que elijas. Se compra una vez y nunca se renueva." },
  },
  extra: {
    kind: "¿Qué vendes?", untilWhen: "¿Hasta qué día?", otherDay: "Otro día",
    passLine: (day: string) => `Todo lo que agregues hasta el ${day} entra en el pase. Después de ese día, quienes lo compraron lo conservan todo.`,
    name: "¿Cómo se llama?", nameHint: "Los jugadores ven este nombre en tu tienda.", code: "Su código:",
    says: "¿Qué reciben los jugadores?", picture: "Agregar una imagen", newPicture: "Cambiar la imagen", noPicture: "Quitar la imagen", none: "Sin imagen",
    price: (name: string) => `¿Cuánto cuesta ${name}?`, youGet: (cut: string) => `Recibes alrededor de ${cut}`,
    cut: (cut: string, price: string) =>
      `Recibes alrededor de ${cut} de cada venta de ${price}. Antes se descuentan las comisiones de la tarjeta y los impuestos, y luego te quedas con el 70%. Puedes cambiar el precio después.`,
    last: "Revísalo y envíalo", lastLine: "Los jugadores no reciben reembolsos por los extras, así que una persona comprueba que funciona antes de que entre en la tienda.",
    rows: { kind: "Tipo", name: "Nombre", says: "Lo que reciben los jugadores", picture: "Imagen", price: "Precio", lastDay: "Último día" },
    waiting: (name: string) => `${name} está esperando revisión`, asked, toStore: "Volver a Tienda", checked, sentBack: "Por qué lo devolvimos", change: "Tu cambio",
    off: "Sacarlo de la tienda", offAsk: (name: string) => `¿Sacar ${name} de la tienda?`, offYes: "Sacarlo", offNo: "Dejarlo",
    offLine: (count: number) => "Nadie más podrá comprarlo. " +
      (count === 0 ? "" : count === 1 ? "La persona que lo compró lo conserva. " : counts(count, { other: "Las # personas que lo compraron lo conservan. " })) + "Puedes volver a ponerlo cuando quieras.",
    offDone: (name: string) => `${name} está fuera de la tienda.`, on: "Volver a ponerlo en la tienda",
    remove: "Eliminar este extra", removeAsk: "¿Eliminar este extra?", removeChange: "Eliminar este cambio", removeChangeAsk: "¿Eliminar este cambio?",
  },
  wrong: {
    kind: "Elige qué vendes.", lastDay: "Elige un día entre hoy y dentro de un año.", name: "Ponle un nombre de 1 a 40 letras.",
    code: "Un código tiene letras minúsculas, números y guiones, hasta 40.", codeUsed: "Tu juego ya usa ese código. Elige otro nombre u otro código.",
    noCode: "Este nombre no tiene ninguna letra de la A a la Z ni ningún número para crear un código. Dale tú un código, como frog-island.",
    codeSent: "Su código no puede cambiar después de enviarlo a revisión, porque tu juego puede estar usándolo.",
    says: "Di qué reciben los jugadores, en 300 letras como máximo.", price: (prices: string) => `Elige uno de estos precios: ${prices}.`,
    noChange: "No hay ningún cambio que eliminar. Usa take-off para sacar este extra de la tienda.",
    onlyRetire: "No hay ningún cambio que eliminar. Un logro que ya se publicó no se puede eliminar, solo retirar.",
    notOut: "Nadie puede conseguir este todavía, así que mejor elimínalo.", retired: "Este está retirado, así que no puede cambiar.",
    how: "Di cómo conseguirlo, en 80 letras como máximo.", secret: "¿Es un secreto hasta que un jugador lo consiga? Di sí o no.",
    unfinished: "Primero responde todas las preguntas.", nothingToSend: "No hay ningún cambio que enviar. Primero cambia algo.", notSent: "Primero envía tu juego a revisión.",
    changed: "Esto cambió mientras estabas aquí. Vuelve a cargar la página.",
  },
  achievements: {
    title: "Logros", add: "Agregar un logro", starting: "Logro nuevo", line: "Tu juego avisa a Ruken cuando un jugador consigue uno. Copia su código en tu juego.",
    empty: "Aún no hay logros", emptyLine: "Dales a los jugadores una meta, como “Recoge 100 monedas”. Tu juego avisa a Ruken cuando lo consiguen.",
    closed: "Aún no puedes enviar logros a revisión. Lo que hiciste está guardado.",
    gameOff: "Tu juego está fuera de Ruken, así que nadie puede revisar esto. Primero vuelve a poner el juego.",
    tile: (live: number, waits: number) => `${counts(live, { one: "# publicado", other: "# publicados" })}${waiting(waits)}`,
    full: "Un juego puede tener 100 logros. Los retirados no cuentan.", failed: "Tus logros no cargaron", have: "lo tienen", fresh: "Nuevo", secret: (name: string) => `Secreto: ${name}`,
    secretLine: "Oculto hasta que un jugador lo consiga", kept: "Los jugadores que lo tienen lo conservan", how: "Cómo avisa tu juego a Ruken",
    name: "¿Cómo se llama?", code: "Su código:", codeLine: "Tu juego lo envía cuando un jugador lo consigue.",
    earn: (name: string) => `¿Cómo consigue un jugador “${name}”?`, earnHint: "Los jugadores lo ven debajo del nombre.",
    hide: (name: string) => `¿Mantener “${name}” en secreto hasta que un jugador lo consiga?`, hideYes: "Sí, mantenerlo en secreto",
    hideYesLine: "Cada jugador ve “Logro oculto” hasta que lo consigue.", hideNo: "No, mostrarlo", hideNoLine: "Los jugadores ven su nombre y cómo conseguirlo.",
    share: (percent: string) => `Lo tiene el ${percent} de los jugadores.`, rows: { name: "Nombre", how: "Cómo conseguirlo", secret: "Secreto", code: "Código" },
    isSecret: "Sí, hasta que un jugador lo consiga", isShown: "No, los jugadores lo ven", checked, asked, waiting: (name: string) => `${name} está esperando revisión`,
    retire: "Retirar este logro", retireAsk: (name: string) => `¿Retirar ${name}?`,
    retireLine: "Los jugadores que lo tienen lo conservan. Nadie más podrá conseguirlo. No puedes traerlo de vuelta.", retireChange: "También se elimina tu cambio.", retireYes: "Retirarlo", retireNo: "Conservarlo",
    toRoom: "Volver a Logros", remove: "Eliminar este logro", removeAsk: "¿Eliminar este logro?", removeChange: "Eliminar este cambio", removeChangeAsk: "¿Eliminar este cambio?",
  },
  kit: {
    title: "Kit de Ruken", line: "Piezas pequeñas que tu juego puede usar. Agrega una línea y usa lo que necesites.", guide: "Guía",
    guideTo: (piece: string) => `Guía: ${piece}`, tile: "Logros, la tarjeta de compra", tileClosed: "La tarjeta de compra, pausa y sonido",
    failed: "Lo que configuraste no cargó", first: "Ponlo antes del script de tu juego.", setUp: (count: number) => counts(count, { one: "# configurado.", other: "# configurados." }),
    achievements: "Tu juego envía una línea cuando un jugador consigue uno.", card: "La tarjeta de compra", cardLine: "Abre tu tienda dentro del juego.",
    events: "Eventos para Números", eventsLine: "Avísanos cuándo empieza y termina un nivel para ver dónde paran los jugadores.",
    lines: {
      earn: "Pon esto donde un jugador lo consigue.", buy: "Pon esto en un botón de compra de tu juego. Ruken pregunta al jugador antes de que pague.",
      owns: "Es true cuando el jugador ya lo tiene. Es false hasta que Ruken responde, así que pregunta cada vez que necesites saberlo.", event: "Pon esto donde ocurre.", stat: "Envía una puntuación o un tiempo como número entero.",
      onpause: "Detén tu juego mientras paused sea true.", onmute: "Quita el sonido mientras muted sea true. Ruken muestra un botón Sonido cuando tu juego tiene esta línea.",
    },
    example: (code: string) => `${code} es un ejemplo. Pon ahí tu propio código.`,
    awardCodes: "Buscar el código de cada logro", extraCodes: "Buscar el código de cada extra", pauses: "Pausa y sonido",
    pause: "Si tu juego no se detiene cuando Ruken lo pausa, sigue detrás del menú.",
    add: "Agregar uno", stat: "Una mejor puntuación o tiempo", event: "Algo que ocurre", name: "¿Qué es?",
    lower: "Más bajo es mejor", higher: "Más alto es mejor", stop: "Detenerlo", stopped: "Detenido",
    full: "Un juego puede tener 20 estadísticas y eventos, contando los que detuviste.", closed: "Aún no puedes agregar estadísticas ni eventos.",
    yours: "Tus estadísticas y eventos", better: "¿Qué es mejor?", toOne: (does: string, name: string) => `${does}: ${name}`, stopAsk: (name: string) => `¿Detener ${name}?`,
    stopLine: "No se guarda nada más. Sus números se quedan en Números, y puedes empezarlo otra vez.", keep: "Dejarlo en marcha", again: "Empezarlo otra vez",
  },
  numbers: {
    most: "El más conseguido", rarest: "El más raro", stats: "Mejores puntuaciones y tiempos", events: "Qué ocurre en tu juego",
    people: (shown: string, n: number) => `${shown} ${n === 1 ? "persona" : "personas"}`, times: (shown: string, n: number) => `${shown} ${n === 1 ? "vez" : "veces"}`, middle: (value: string) => `El valor del medio es ${value}`,
    none: "Aún nada", earned: "Ganaste", fees: "De extras, después de comisiones",
  },
  // The check by a person at Ruken, and one game's store turned off.
  check: {
    extra: "Extra", achievement: "Logro", language: "Idioma", edition: "Versión", locked: "Bloqueado", unlocked: "Desbloqueado", now: "En la tienda ahora", waiting: "En espera",
    play: "Juégalo con el extra bloqueado y luego desbloqueado.", earn: "Consíguelo en el juego. Aparece una nota cuando el juego envía el código.",
    editionPlay: "Juega esta versión desde el principio. Busca cualquier cosa que sus respuestas no mencionen.",
    editionRows: { says: "Lo que leen los jugadores", age: "Edad", files: "Sus archivos", content: "Lo que dijeron que contiene", scan: "Lo que encontró nuestro análisis" },
    editionPlays: { live: "Sus archivos son los que tienen ahora los jugadores. Solo cambiaron su texto o sus respuestas.", waiting: "Los jugadores aún no tienen estos archivos." },
    editionBytes: (size: string) => `${size} en total`, newFiles: "Sus archivos",
    letInVersion: { new: (name: string) => `¿Aceptar ${name}? Los jugadores pueden elegirla de inmediato.`, change: (name: string) => `¿Aceptar los cambios de ${name}? Los jugadores los tienen de inmediato.` },
    plays: { live: "Esta es la versión que tienen ahora los jugadores.", waiting: "Esta es la versión que espera revisión. El juego aún no ha salido." },
    // True of one that players can't see yet, too: its game may not be out, or its maker took it out of the store.
    letIn: { new: (name: string) => `¿Aceptar ${name}? Tu sí cuenta de inmediato.`, change: (name: string) => `¿Aceptar los cambios de ${name}? Tu sí cuenta de inmediato.` },
    noKit: "Este juego no usa el kit de Ruken.", why: "¿Por qué devolverlo?", note: "Cuenta más al autor", accepted: "Aceptado.",
    returned: "Devuelto. Avisamos al autor.", reason: "Elige un motivo.", old: "El autor cambió esto. Mira el nuevo.",
    noGame: "No hay ninguna versión de este juego para jugar, así que aún no puede entrar. Devuélvelo o espera los archivos del juego.",
    closed: "Ruken aún no acepta logros. Este puede esperar, o puedes devolverlo.",
    over: "Esta temporada ya terminó. Devuélvelo para que su autor elija otro último día.",
  },
  off: {
    title: "Tienda", go: "Desactivar su tienda", ask: (game: string) => `¿Desactivar la tienda de ${game}?`,
    line: (game: string, maker: string) => `Nadie podrá empezar a comprar los extras de ${game} hasta que se active otra vez. Un pago que ya empezó todavía puede terminar. ` +
      `Los jugadores conservan lo que compraron, y el juego sigue publicado. ` +
      `${maker} ve: “Tu tienda está desactivada mientras revisamos denuncias”.`,
    why: "¿Por qué?", by: (who: string, when: string) => `Tienda desactivada · por ${who} · ${when}. Los jugadores conservan lo que compraron.`, on: "Activar su tienda",
  },
} satisfies SellingWords;
