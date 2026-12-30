import { countsIn } from "../counts.ts";
import type { MoneyWords } from "./shape.ts";

// Money and statements (Slice 10). Keep copy for the other pages in ../moneypages so these first loads stay small.
// Amounts, days, months, percents and names come in already written for the person's language.
const counts = countsIn("es");
/** Months come in small letters, and some lines start with one. */
const first = (month: string) => month.charAt(0).toUpperCase() + month.slice(1);
const connection = "Revisa tu Wi-Fi o tus datos e inténtalo de nuevo.";
const didntSend = `No se envió. ${connection}`;
const didntSave = `No se guardó. ${connection}`;
const retry = "Reintentar";
const oldStay = "Hasta que todos digan que sí, sigue el reparto anterior.";
const teamMember = "Alguien del equipo";
// Only while payouts are on: in the free beta nothing shows up.
const showsHere = "Cuando los miembros compren tus extras o jueguen tus juegos, el dinero aparecerá aquí.";
// The same words as How makers are paid, in ../makerpages. True while nobody pays.
const nobodyPays = "Todavía nadie paga: Ruken es gratis hasta el lanzamiento.";
const isItYours = "¿Esta billetera es tuya?";
const taxFirst = "Lo necesitamos antes de poder pagarte.";
// Once a payday is over and it still wasn't sent, on Money and in a statement. No day is in it: nobody can promise one.
const paydayLate = "El día de pago va con retraso. Tu dinero está seguro, y te avisaremos cuando se envíe.";
const fans = (n: number) => counts(n, { one: "# fan", other: "# fans" });
const players = (n: number) => counts(n, { one: "# jugador", other: "# jugadores" });
const sees = "Esto solo lo ven tú, las personas que tienen una parte y la gente de Ruken que lo necesita.";

export const words = {
  locale: "es",
  /** What every amount is in, as Intl calls it. The same in every language. */
  currency: "USD",
  title: "Dinero",
  back: "Volver a Dinero",
  studio: "Volver a Estudio",
  studioName: "Estudio",
  connection,
  retry,
  failed: "Tu dinero no cargó",
  loading: "Cargando",
  limited: "Hiciste eso muchas veces. Espera un poco e inténtalo de nuevo.",
  missing: "No encontramos esto.",
  page: {
    // "From" the 10th and the 15th: people at Ruken press the buttons, and no day is promised that depends on them.
    line: (least: string) =>
      `Los estados de cuenta se cierran a partir del día 10. Pagamos a partir del día 15, cuando se te deban al menos ${least}. ${sees}`,
    // For someone under 18, whom nobody pays yet, so it promises no payday.
    young: `Los estados de cuenta se cierran a partir del día 10. ${sees}`,
    // While nobody can pay or be paid. Nothing here speaks of a bank, a wallet or a tax form, because none can be added.
    off: (least: string) =>
      `${nobodyPays} Desde el lanzamiento, los estados de cuenta se cierran a partir del día 10, y pagamos a partir del día 15, cuando se te deban al menos ${least}. ${sees}`,
    // While payouts are off, `pay.off` says it instead.
    none: "Aún no hay dinero",
    noneLine: showsHere,
    noneBank: "Agrega un banco ahora para tenerlo listo.",
    paused: "El día de pago está en pausa. Tu dinero está seguro.",
    late: (month: string) =>
      `El estado de cuenta de ${month} va con retraso. Tu dinero está seguro, y te avisaremos cuando se cierre.`,
    overdue: paydayLate,
    // One that isn't as it was written. For the owner to read.
    missing: (n: number) =>
      counts(n, {
        one: "Falta aquí # de tus estados de cuenta. Tiene algún problema, y lo estamos investigando.",
        other: "Faltan aquí # de tus estados de cuenta. Tienen algún problema, y lo estamos investigando.",
      }),
    moved: (day: string) => `Los bancos están cerrados el día 15, así que pagamos a partir del ${day}.`,
    // The three tiles.
    coming: (day: string) => `Llega a partir del ${day}`,
    paid: (day: string) => `Pagado el ${day}`,
    waiting: "En espera",
    sent: "En camino",
    soFar: (month: string) => `${first(month)} hasta ahora`,
    final: (day: string) => `Se cierra a partir del ${day}`,
    poolLater: "El fondo de los autores se suma a partir del día 10.",
    // Once a 10th has passed and its month still isn't final.
    poolLate: "El fondo de los autores se suma cuando se cierra el estado de cuenta del mes.",
    year: (studio: string) => `${studio} este año`,
    upTo: (month: string) => `Hasta ${month}`,
    open: (studio: string) => `Cualquiera puede ver cómo se reparte el dinero de ${studio}, pero nunca cuánto.`,
    openGo: "Ver esa página",
    // While the maker is under 18.
    openFriends: (studio: string) =>
      `Por ahora, solo los amigos de ${studio} pueden ver cómo se reparte su dinero, pero nunca cuánto.`,
  },
  /** One card on top, and only the person themselves and staff ever see it. The keys are what `payState()` answers. */
  pay: {
    // `page.off` stands above it and says that nobody pays yet.
    off: {
      title: "Aún no hay dinero",
      line: "Desde el lanzamiento, ganas cuando los miembros compran tus extras o juegan tus juegos.",
    },
    suspended: {
      title: "Tu dinero espera",
      line: "No pagamos mientras tu cuenta está en pausa. Tu dinero está seguro.",
    },
    "in-flight": {
      title: "Estamos preguntando a Coinflow por tu último pago.",
      line: "Aún no sabemos si se completó. El resto de tu dinero espera hasta saberlo.",
    },
    owes: {
      title: "Aún no hay nada que pagarte",
      line: (amount: string) => `Se descontarán ${amount} de lo próximo que ganes. No tienes que enviarnos nada.`,
    },
    nothing: { title: "Aún no hay dinero", line: showsHere },
    "under-18": { title: "Tu dinero está seguro.", line: "Aún no podemos pagar a menores de 18 años." },
    "no-way": {
      title: "Aún no has agregado un banco",
      line: "Tu parte espera hasta que lo hagas. Sirve un banco o una billetera USDC.",
      go: "Agregar un banco",
    },
    "bank-no": {
      bank: (day: string) => `Tu banco rechazó el pago del ${day}.`,
      bankLine: (amount: string) =>
        `Tus ${amount} están seguros con nosotros. Revisa tu banco. Cuando esté arreglado, los enviamos el próximo día de pago en que se te pueda pagar.`,
      wallet: (day: string) => `El pago del ${day} no llegó a tu billetera.`,
      walletLine: (amount: string) =>
        `Tus ${amount} están seguros con nosotros. Revisa la dirección de tu billetera. Cuando esté arreglada, los enviamos el próximo día de pago en que se te pueda pagar.`,
      go: "Arreglarlo",
    },
    confirm: {
      title: isItYours,
      line: "Cambiaste a dónde va tu dinero, así que primero te preguntamos. Tu dinero espera hasta que digas que sí.",
      go: "Revisarlo",
      firstLine: "Agregaste una billetera, así que primero te preguntamos. Tu dinero espera hasta que digas que sí.",
    },
    checking: {
      title: "Coinflow está comprobando quién eres",
      line: "Coinflow tiene que hacerlo antes de tu primer pago. Tu dinero espera, y está seguro.",
    },
    "check-no": {
      title: "Coinflow no pudo comprobar quién eres",
      line: "Abre el formulario de Coinflow e inténtalo de nuevo. Tu dinero espera, y está seguro.",
      go: retry,
      // Never checked yet.
      first: "Una cosa más: Coinflow comprueba quién eres",
      firstLine: "Tiene que hacerlo antes de tu primer pago. Tu dinero espera, y está seguro.",
      firstGo: "Abrir el formulario",
      // The form was finished, and then Coinflow couldn't be asked what came of it.
      unasked: {
        title: "Aún no pudimos contactar con Coinflow",
        line: "Así que todavía no sabemos el resultado de tu comprobación. Tu dinero espera, y está seguro.",
        go: retry,
      },
    },
    tax: {
      title: "Una cosa más: el formulario de impuestos",
      line: taxFirst,
      go: "Completarlo",
      fix: "Hay que corregir tu formulario de impuestos",
      fixLine: "Algo no está bien. Tu dinero espera hasta que se corrija.",
      fixGo: "Corregirlo",
    },
    // Nothing worked before the 10th, so this payday pays them nothing. `small` is the title for someone owed less than we pay out.
    "next-time": {
      title: (next: string) => `Cobras a partir del ${next}`,
      small: (next: string) => `Tu próximo día de pago es el ${next}`,
      // While payday is paused or a statement is late, so no day is sure.
      unsure: "Tu dinero espera",
      line: (day: string) => `Tu banco o billetera llegó tarde para el ${day}. Tu dinero está seguro.`,
    },
    small: {
      title: (least: string) => `Cobras cuando se te deban ${least}`,
      line: (amount: string) => `Por ahora se te deben ${amount}. Esperan aquí hasta entonces.`,
    },
    "pay-no": {
      title: "Coinflow rechazó tu pago dos veces",
      line: "Tu dinero está seguro con nosotros. Alguien de Ruken le pregunta a Coinflow por qué, y lo intentamos otra vez el próximo día de pago.",
    },
    ready: { title: (day: string) => `Llega a partir del ${day}`, line: "No tienes que hacer nada." },
  },
  /** All that others in a split are told about someone. Why, when it isn't a missing bank or wallet, is nobody else's to know. */
  others: {
    noWay: (name: string) => `espera hasta que ${name} agregue un banco o una billetera`,
    waits: (name: string) => `la parte de ${name} espera`,
  },
  // Money held while a person at Ruken looks. That person picks one of these reasons, and writes nothing to them: the keys are `HOLD_REASONS`. Unit I4's, for the owner to read.
  held: {
    title: (amount: string) => `${amount} en espera mientras lo revisamos`,
    why: (reason: string) => `Motivo: ${reason}`,
    reasons: {
      plays: "Estamos revisando las partidas de este mes.",
      studio: "Estamos revisando algo de este estudio.",
      check: "Revisamos algunos pagos a mano. Este es uno de ellos.",
    },
    line: "Si todo está bien, vuelve a lo que se te debe. Si las partidas eran falsas, vuelve al fondo de los autores.",
    creator: "Esto es un pago de creador. Si las partidas eran reales, el dinero vuelve a lo que se te debe.",
    creatorFake: (amount: string) => `Lo revisamos, y las partidas no eran reales. No ganas estos ${amount} por ellas.`,
    paid: (amount: string) => `Lo revisamos, y todo está bien. ${amount} vuelven a lo que se te debe.`,
    fake: (amount: string) =>
      `Lo revisamos, y las partidas no eran reales. ${amount} volvieron al fondo de los autores.`,
  },
  earned: {
    title: "Lo que ganaste",
    back: "Volver a Lo que ganaste",
    home: "Volver al estudio de creador",
    homeName: "Estudio de creador",
    total: "Tu total",
    line: "Los autores que activan un fondo para creadores te pagan cuando tus clips de fan y tus transmisiones les traen jugadores.",
    year: "Pagado este año",
    payments: (n: number) => counts(n, { one: "# pago", other: "# pagos" }),
    all: "Por todo lo que haces en Ruken",
    atLeast: (n: number) => counts(n, { one: "# jugador o más", other: "# jugadores o más" }),
    from: (month: string) => `De dónde vino el dinero de ${month}`,
    clips: "clips de fan",
    streams: "transmisiones",
    brought: (players: string) => `trajiste a ${players.replace(/^Menos/, "menos")}`,
    "players-back": (players: string) => `${players} · dinero devuelto`,
    "players-again": (players: string) => `${players} · al final el pago sí entró`,
    waits: (amount: string) => `${amount} en espera, porque los jugadores nuevos aún pueden recuperar su dinero.`,
    held: "Dinero retenido",
    studio: "Estudio",
  },
  statements: {
    title: "Estados de cuenta",
    none: "Aún no hay estados de cuenta",
    older: "Meses anteriores",
    open: "Abrir",
    openOne: (month: string) => `Abrir ${month}`,
    openOf: (month: string, studio: string) => `Abrir ${month} de ${studio}`,
    final: (month: string) => `${first(month)} · cerrado`,
    paid: (month: string, day: string) => `${first(month)} · pagado el ${day}`,
    waits: (month: string) => `${first(month)} · tu parte espera`,
    part: (month: string) => `${first(month)} · una porción de tu parte espera`,
    fake: (month: string) => `${first(month)} · dinero devuelto al fondo de los autores`,
  },
  statement: {
    /** The browser's title for one. */
    tab: (month: string, studio: string) => `${first(month)} · ${studio}`,
    final: (day: string) => `Cerrado el ${day}.`,
    coming: (day: string) => `Llega a partir del ${day}.`,
    paid: (day: string) => `Pagado el ${day}.`,
    overdue: paydayLate,
    made: (studio: string) => `Lo que ganó ${studio}`,
    total: (studio: string) => `El dinero de ${studio}`,
    shared: "Repartido",
    /** The keys are the first part of a line's key. */
    lines: {
      sales: (n: number) => `Extras vendidos · ${counts(n, { one: "# venta", other: "# ventas" })}`,
      fees: "Impuestos y comisiones de pago",
      ruken: (percent: string) => `Ruken se queda con el ${percent}`,
      pool: (hours: number) =>
        `Fondo de los autores · de miembros que jugaron ${counts(hours, { one: "# hora", other: "# horas" })}`,
      fans: (n: number) => `Trae a un fan · ${fans(n)}`,
      "fan-back": "Un fan recuperó su dinero",
      dispute: "Retirado por una empresa de tarjetas",
      "dispute-back": "Una empresa de tarjetas lo devolvió",
      fix: (month: string) => `Una corrección de ${month}`,
      creators: (part: string, made: string) =>
        `Fondo para creadores · hasta el ${part} de lo que ganaron tus juegos (${made})`,
      "creators-back": "Ajuste del fondo para creadores",
    },
    /** What a line says when it's opened. A fix says the reason staff wrote. */
    more: {
      fees: "Lo que cuesta cobrar cada pago, y los impuestos que incluya.",
      ruken: "Se calcula después de impuestos y comisiones de pago.",
      pool: "La parte de cada miembro va a los juegos que jugó, según sus propias horas. El dinero de los miembros que no jugaron nada se reparte según las horas de todos.",
      fans: "La mitad de lo que cada fan que trajiste suma al fondo de los autores.",
      creators: "La parte de cada juego va a los creadores que trajeron jugadores a ese juego.",
      "creators-back": "Un cambio en el pago a creadores de un mes anterior.",
      "fan-back": "Tu parte de ese pago también se devuelve.",
      dispute:
        "La persona que pagó pidió a su banco que le devolviera el dinero, y lo recuperó. Tu parte también se devuelve.",
      "dispute-back": "El banco cambió su respuesta, así que tu parte vuelve a ser tuya.",
    },
    person: (name: string, percent: string) => `${name} · ${percent}`,
    you: (name: string) => `Tú (${name})`,
    left: "Alguien que se fue",
    waits: "tu parte espera",
    part: "una porción de tu parte espera",
    toBank: (end: string) => `dinero a tu banco, terminado en ${end}`,
    toWallet: (end: string) => `USDC a tu billetera, terminada en ${end}`,
    paidBank: (end: string) => `pagado a tu banco, terminado en ${end}`,
    paidWallet: (end: string) => `pagado a tu billetera, terminada en ${end}`,
    below:
      "Este mes está por debajo de cero, así que se descuenta de lo que entre después. Nadie tiene que enviarnos dinero.",
    failed: "Este estado de cuenta no cargó",
    save: "Guardar como archivo",
    saving: "Guardando",
    saveFailed: didntSave,
    file: {
      name: (month: string) => `ruken-dinero-${month}.csv`,
      columns: { line: "Línea", game: "Juego", amount: "Dólares estadounidenses", why: "Motivo" },
    },
  },
  // A question about one line, or about held money.
  ask: {
    go: "Preguntar",
    title: "Preguntar sobre esta línea",
    held: "Preguntar sobre este dinero",
    heldMoney: "Dinero retenido",
    label: "Tu pregunta",
    hint: "Escribe tu pregunta",
    about: (line: string) => `Preguntar sobre ${line}`,
    yours: (question: string) => `Preguntaste: ${question}`,
    line: "Una persona de Ruken responde en la bandeja del estudio.",
    send: "Enviar",
    sending: "Enviando",
    failed: didntSend,
    sent: "Enviado. Una persona responde en la bandeja del estudio.",
    asked: "Pregunta enviada · esperando respuesta",
    answered: (when: string) => `Ruken respondió · ${when}`,
    empty: "Primero escribe tu pregunta.",
    long: (most: number) => `Usa ${most} letras como máximo.`,
    many: (most: number) =>
      counts(most, {
        one: "Puedes hacer # pregunta al día. Deja esta para mañana.",
        other: "Puedes hacer # preguntas al día. Deja esta para mañana.",
      }),
    late: (days: number) =>
      counts(days, {
        one: "Puedes preguntar durante # día después de que se cierra un estado de cuenta. Ese plazo ya pasó.",
        other: "Puedes preguntar durante # días después de que se cierra un estado de cuenta. Ese plazo ya pasó.",
      }),
    /** In the terminal, where each line has a number. */ which: (last: number) => `Elige una línea del 1 al ${last}.`,
  },
  pool: {
    line: "Paga a los creadores que traen jugadores a tus juegos con sus clips de fan y transmisiones.",
    part: (percent: string) => `${percent} de lo que ganan tus juegos`,
    change: "Cambiar el fondo para creadores",
    how: "Cuánto de lo que ganan tus juegos",
    save: "Guardar",
    ask: "Preguntar a todos",
    needs: "Todas las personas que comparten el dinero tienen que decir que sí primero.",
    sharesAsked: "Ya les estás preguntando a todos por el reparto. Espera sus respuestas o retira eso primero.",
    today: "Alguien a quien preguntaste hoy no ha respondido. Inténtalo de nuevo mañana.",
    leaving: "Alguien que tiene una parte está cerrando su cuenta. Inténtalo de nuevo en dos semanas.",
    same: "Ese ya es el plan para el próximo mes.",
    players,
    few: "Menos de 10 jugadores",
    paid: (amount: string, n: number) => `${amount} a ${counts(n, { one: "# creador", other: "# creadores" })}`,
    clips: (count: string) => `${count} por clips de fan`,
    streams: (count: string) => `${count} por transmisiones`,
    brought: "Jugadores que trajeron",
    payout: "Pagado a creadores",
    most: "Más jugadores traídos",
    who: "Contamos a los jugadores que eran nuevos en el juego cuando tocaron Jugar en el clip o la transmisión de un creador. Tienen 30 días para jugar al menos 15 minutos como miembros que pagan.",
    howShared:
      "Si un mes los clips o las transmisiones no trajeron a nadie, su parte va al otro lado. Si ninguno de los dos trajo a nadie, se queda en tu estudio.",
    limited: (part: string) =>
      `Este mes perdiste dinero en otra parte, así que los creadores reciben como máximo el ${part} de todo tu mes.`,
    game: "Un juego",
    title: "Fondo para creadores",
    off: "Desactivado",
    split: "Cómo se divide",
    half: "Mitad y mitad",
    parts: (clips: string, streams: string) => `Clips de fan ${clips} · transmisiones ${streams}`,
    wants: (name: string) => `${name} quiere cambiar el fondo para creadores`,
    first: "Se descuenta primero, antes de que nadie reciba su parte. Nada cambia hasta que todos digan que sí.",
    from: (day: string) => `Desde el ${day}`,
    now: "Ahora",
    wanted: "Lo que se pide",
    starts: (day: string) => `Empieza el ${day} si todos dicen que sí este mes.`,
    shares: (day: string) => `Reparto desde el ${day}`,
    before: (day: string, part: string) => `Desde el ${day}, primero va el ${part} al fondo para creadores.`,
    stops: (day: string) => `Desactivado desde el ${day}. Los creadores conservan lo que ganaron hasta entonces.`,
    agreed: (day: string) => `Todos dijeron que sí a este cambio desde el ${day}.`,
    waiting: (names: string) => `Propuesta enviada · falta la respuesta de ${names}`,
    no: (name: string) => `Dijiste que no. Nada cambia, y ${name} ve tu respuesta.`,
    refused: (names: string) => `Dijeron que no: ${names}. Así que nada cambia.`,
    again: (day: string) => `Puedes preguntar otra vez el ${day}.`,
    ended:
      "Tu última propuesta terminó. No cambió nada. Una propuesta termina después de 7 días, cuando la retiras, o cuando ya no se le puede preguntar a alguien que participa.",
  },
  shares: {
    title: "Quién recibe una parte",
    row: (name: string, now: string) => `${name} · ahora ${now}`,
    fresh: (name: string) => `${name} · parte nueva`,
    you: "Tú",
    agreed: "Todos dijeron que sí a este reparto. Para cambiarlo, todos tienen que decir que sí otra vez.",
    soon: (day: string) => `Todos dijeron que sí. Este reparto empieza el ${day}. Hasta entonces, sigue el anterior.`,
    // An ask that is open while agreed shares haven't started yet.
    both: (day: string) => `El reparto al que todos dijeron que sí empieza el ${day}, y este espera el sí de todos.`,
    alone: "Por ahora, solo tú.",
    aloneGo: "Compartir el dinero",
    change: "Cambiar el reparto",
    see: "Ver la propuesta",
    asked: (names: string) => `Propuesta enviada · falta la respuesta de ${names}`,
    oldStay,
    // An ask that waits for the reader. It's the first row on Money.
    wants: (name: string) => `${name} quiere cambiar el reparto`,
    wantsLine: "Todos tienen que decir que sí",
    look: "Revisarla",
    saidYes: "Dijiste que sí",
    saidNo: "Dijiste que no",
    // For whoever asked. It never says which of the two it was, or why someone can't be in it.
    ended:
      "Tu última propuesta terminó. No cambió nada. Una propuesta termina cuando la retiras, o cuando ya no se le puede preguntar a alguien que participa.",
    // Who can see what on the public page. Only friends can, while the maker is under 18, and it isn't there without a game out and the maker's page up.
    // `who` starts the sentence in `now` and in the second one of `later`.
    seen: {
      anyone: "Cualquier persona",
      friends: (studio: string) => `Por ahora, solo un amigo de ${studio}`,
      each: "la parte de cada persona",
      named: "tu nombre y tu parte",
      share: "tu parte",
      now: (who: string, what: string, studio: string) =>
        `${who} puede ver ${what} en la página de dinero de ${studio}, pero nunca cuánto.`,
      later: (who: string, what: string, studio: string) =>
        `${studio} tendrá una página de dinero cuando haya salido un juego y su propia página esté publicada. ${who} podrá ver ${what} ahí, pero nunca cuánto.`,
      // For someone under 18 who is asked.
      member: `Ahí apareces como “${teamMember}”, sin tu nombre.`,
    },
  },
  // How you're paid. None of it shows while nobody can be paid.
  ways: {
    title: "Cómo cobras",
    line: "Elige una forma. Un cambio hecho antes del día 10 cuenta para el día de pago de ese mes.",
    bank: (end: string) => `Dinero a tu banco, terminado en ${end}`,
    wallet: (end: string) => `USDC a tu billetera, terminada en ${end}`,
    here: "Tu parte va aquí. La envía Coinflow.",
    said: "Tu banco rechazó el pago",
    change: "Cambiar",
    cash: "Dinero",
    usdc: "USDC",
    toBank: (end: string) => `A tu banco, terminado en ${end}`,
    toWallet: (end: string) => `A tu billetera, terminada en ${end}`,
    noBank: "Aún sin banco",
    noWallet: "Aún sin billetera",
    noWalletTitle: "Aún no tienes billetera USDC",
    noWalletLine: "Agrega una primero.",
    addBank: "Agregar un banco",
    addWallet: "Agregar una billetera",
    changeBank: "Cambiar el banco",
    changeWallet: "Cambiar la billetera",
    set: (day: string, way: string, next: string) =>
      `El pago del ${day} ya está decidido: ${way}. Un cambio ahora empieza el ${next}.`,
    next: "Tu próximo pago",
    inBank: (amount: string) => `${amount} en tu banco`,
    inUsdc: (amount: string) => `${amount} en USDC`,
    nothing: "Aún nada: tu parte espera un banco o una billetera",
    // How a payday that is already set is made, inside `set`.
    setBank: "dinero a tu banco",
    setWallet: "USDC a tu billetera",
    walletSaid: "Tu pago no llegó a tu billetera",
    save: "Guardar",
    saving: "Guardando",
    failed: didntSave,
    saved: (day: string) => `Guardado. Te pagamos de esta forma desde el ${day}.`,
  },
  // These three messages also appear on Money or a statement. The rest of each group lives in ../moneypages.
  add: { gone: "Se cerró tu sesión, así que no se guardó nada. Inicia sesión e inténtalo de nuevo." },
  answer: { stuck: "Alguien de esta propuesta está cerrando su cuenta, así que no puede completarse." },
  tax: { done: "Formulario de impuestos listo" },
  fans: {
    title: "Trae a un fan",
    go: "Tu enlace",
    line: (studio: string) =>
      `Cuando alguien se une a Ruken desde tu enlace, la mitad de lo que suma al fondo de los autores llega a ${studio} durante 12 meses, juegue lo que juegue.`,
    row: "Comparte tu enlace.",
    beta: "Los fans que se unen ahora cuentan desde su primer pago.",
    link: "Tu enlace",
    share: "Compartir tu enlace",
    shareName: "tu enlace",
    message: (studio: string) => `Únete a Ruken desde el enlace de ${studio}`,
    address: (handle: string) => `ruken.io/join/@${handle}`,
    none: "Aún no hay fans",
    noneLine: "Pon tu enlace donde están tus jugadores: tu página de itch.io, tus videos, tus publicaciones.",
    noGame: "Tu enlace funciona cuando haya salido un juego tuyo y tu propia página esté publicada.",
    brought: "Fans que trajiste",
    count: fans,
    from: "por tu enlace",
    inMonth: (amount: string, month: string) => `${amount} en ${month}`,
    months: "Mes a mes",
    ends: "Terminan los 12 meses del primer fan",
    ended: (n: number) =>
      counts(n, {
        one: "Sigue contando · terminaron los 12 meses de # fan",
        other: "Sigue contando · terminaron los 12 meses de # fans",
      }),
    rule: "Sale del fondo de los autores, nunca del fan. Quien ya era miembro no cuenta.",
    who: "Ves cuántas personas se unieron, nunca quiénes.",
  },
  // One line each, on pages that have words of their own.
  home: {
    title: "Dinero",
    none: "Aún no hay dinero",
    soFar: (month: string, amount: string) => `${first(month)} hasta ahora: ${amount}`,
    asked: "Un reparto espera tu respuesta",
  },
} satisfies MoneyWords;

export { connection, didntSend, isItYours, nobodyPays, taxFirst, teamMember };
