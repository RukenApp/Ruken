import { countsIn } from "../counts.ts";
import { words as money, connection, didntSend, isItYours, nobodyPays, taxFirst, teamMember } from "../money/es.ts";
import type { MoneyPageWords } from "./shape.ts";

// The pages and server replies that need more than Money and statements.
const counts = countsIn("es");
const starts = "El reparto nuevo empieza el mes siguiente a que todos digan que sí.";
const feesFirst = "Antes se descuentan los impuestos y las comisiones de pago.";

export const words = {
  ...money,
  shares: {
    ...money.shares,
    edit: {
      title: "Cambiar el reparto",
      line: (studio: string) => `Quién recibe qué del dinero de ${studio}. ${starts}`,
      now: (percent: string) => `ahora ${percent}`,
      share: (name: string) => `La parte de ${name}, en porcentaje`,
      add: "Agregar a una persona",
      address: "Su dirección de Ruken",
      addGo: "Agregar",
      remove: (name: string) => `Quitar a ${name}`,
      right: "Suma 100%",
      over: (total: number, off: number) => `Suma ${total}%. Quita ${off}.`,
      under: (total: number, more: number) => `Suma ${total}%. Agrega ${more} más.`,
      instead:
        "Ya preguntaste. Si preguntas otra vez, la propuesta nueva reemplaza a la anterior, y todas las demás personas tienen que responder de nuevo.",
      go: "Preguntar a todos",
      sending: "Preguntando",
      failed: didntSend,
    },
    waiting: {
      title: "Esperando a todos",
      yes: "Sí",
      none: "En espera",
      no: "Dijo que no",
      refused: (name: string) =>
        `${name} dijo que no, así que sigue el reparto anterior. Habla con ${name} y pregunta otra vez.`,
      back: "Retirarla",
      again: "Preguntar otra vez",
      // Until the person who said no can be asked again.
      wait: (names: string, day: string) =>
        `Dijeron que no: ${names}. Así que sigue el reparto anterior. Puedes preguntar otra vez el ${day}.`,
      againLine: "Si preguntas otra vez, todas las demás personas tienen que responder de nuevo.",
    },
    wrong: {
      whole: "Usa números enteros del 1 al 100.",
      nobody: "No puedes agregar a esa persona. Revisa la dirección.",
      oneOf: "No puedes agregar a una de esas personas. Revisa las direcciones.",
      sum: "Las partes tienen que sumar 100%.",
      twice: "Ya está en la lista.",
      full: (most: number) =>
        counts(most, {
          one: "Como máximo # persona puede compartir el dinero de un estudio.",
          other: "Como máximo # personas pueden compartir el dinero de un estudio.",
        }),
      same: "Este ya es el reparto actual. Primero cambia algo.",
      open: "Algo cambió en tu última propuesta. Mírala primero.",
      many: "Cambiaste el reparto muchas veces en esta hora. Espera un poco e inténtalo de nuevo.",
      wait: (names: string, day: string) => `Dijeron que no: ${names}. Puedes preguntar otra vez el ${day}.`,
      today: (names: string) => `Hoy ya preguntaste a ${names}. Puedes preguntar otra vez mañana.`,
      fresh: (most: number) =>
        `${counts(most, { one: "Puedes preguntar a # persona nueva al día.", other: "Puedes preguntar a # personas nuevas al día." })} Quita a alguien o pregunta mañana.`,
      leaving:
        "Alguien que tiene una parte está cerrando su cuenta, así que el reparto aún no puede cambiar. Inténtalo de nuevo en dos semanas.",
      pool: "Ahora mismo les estás preguntando a todos por el fondo para creadores. Espera sus respuestas o retira eso primero.",
      over: "Esta propuesta terminó, así que tu respuesta no puede cambiar.",
      changed: "Alguien acaba de cambiar su respuesta. Mírala otra vez antes de volver a preguntar.",
    },
  },
  // One ask, as each person in it reads it. Some have never made a game. `today` shows while nobody can be paid.
  answer: {
    title: (name: string) => `${name} quiere cambiar el reparto`,
    line: (studio: string) =>
      `Esto cambia quién recibe una parte del dinero de ${studio}. ${starts} Hasta entonces, nada cambia.`,
    what: (studio: string) =>
      `${studio} hace juegos en Ruken. Una parte es lo que te toca del dinero que ganan esos juegos.`,
    // The names of the list, and how a row is read out. Once the new shares count, or newer ones do, the first of the two isn't "now".
    list: "Reparto ahora y después",
    listPast: "Reparto antes y después",
    from: (before: string, after: string) => `${before} → ${after}`,
    same: (percent: string) => `${percent}, igual`,
    fromSaid: (before: string, after: string) => `ahora ${before}, después ${after}`,
    fromSaidPast: (before: string, after: string) => `antes ${before}, después ${after}`,
    today: nobodyPays,
    lose: "Ya no tendrás una parte.",
    // Nobody can say yes to it, or ask again, until that person keeps their account after all.
    ...money.answer,
    yes: "Sí, está bien",
    no: "No, dejarlo como está",
    sending: "Enviando",
    failed: didntSend,
    saidYes: (names: string) => `Dijiste que sí. Falta la respuesta de ${names}.`,
    saidNo: (name: string) => `Dijiste que no. Sigue el reparto anterior, y ${name} ve tu respuesta.`,
    change: "Cambiar mi respuesta",
    agreed: (day: string) => `Todos dijeron que sí. Este reparto empieza el ${day}.`,
    replaced: "Un reparto más nuevo ocupó el lugar de este.",
    // For everyone in it, whoever took it back. It also ends when someone in it closes their account, and then their share can change.
    gone: "Esta propuesta terminó. No cambió nada.",
  },
  add: {
    title: "¿Dónde te pagamos?",
    done: "Dónde te pagamos",
    bank: "Un banco",
    wallet: "Una billetera USDC",
    bankLine:
      "Coinflow hace el pago y guarda tus datos bancarios. Nosotros guardamos los últimos 4 números y el país de tu banco.",
    form: "El formulario de Coinflow para tu banco",
    // The bank's numbers are typed on Coinflow's own page, which opens inside ours.
    formLine: "Escribes tus datos bancarios en el formulario de Coinflow. Ahí también comprueba quién eres.",
    open: "Abrir el formulario de Coinflow",
    opening: "Abriendo",
    close: "Cerrar el formulario",
    noPad: "No puedes usar un control en este formulario. Usa la pantalla táctil, un mouse o un teclado.",
    down: `El formulario de Coinflow no cargó. ${connection}`,
    checking: "Coinflow lo está comprobando",
    unfinished:
      "El formulario de Coinflow no está terminado, así que no se guardó ningún banco. Ábrelo otra vez cuando quieras.",
    // The form was finished, and then Coinflow couldn't be asked which bank it was.
    notSaved: "No pudimos contactar con Coinflow, así que tu banco aún no está guardado. Inténtalo de nuevo.",
    // The form gave a bank that a pay couldn't get to. Only the press uses it again.
    refused: "Ese banco rechazó el pago la última vez. Agrega otro o inténtalo de nuevo con este.",
    tryAgain: "Probar este banco otra vez",
    walletRefused: "Un pago no llegó a esta billetera la última vez. Agrega otra o inténtalo de nuevo con esta.",
    tryWallet: "Probar esta billetera otra vez",
    // The form gave a bank from before, and they chose another way after it.
    older: (end: string) => `Antes tenías el banco terminado en ${end}. ¿Quieres que te paguemos ahí otra vez?`,
    useIt: "Usar este banco",
    ...money.add,
    walletLine:
      "Guardamos esta dirección para poder pagarte. La gente de Ruken que lleva el día de pago solo ve el final.",
    usdc: "USDC es dinero digital. 1 USDC está hecho para valer 1 dólar estadounidense.",
    twice: "Revísala dos veces. El dinero enviado a una dirección incorrecta no puede volver.",
    network: (network: string) => `Tiene que ser una billetera USDC en ${network}.`,
    address: "La dirección de tu billetera USDC",
    walletWrong: "Esa dirección de billetera no parece correcta. Revísala e inténtalo de nuevo.",
    yours: isItYours,
    yes: "Sí, es mía",
    no: "No, cambiarla",
    saved: "Guardado",
    bankFrom: (day: string, end: string) => `Desde el ${day} pagamos al banco terminado en ${end}.`,
    walletFrom: (day: string, end: string) => `Desde el ${day} pagamos a la billetera terminada en ${end}.`,
    bankTax: (end: string) => `Tu parte irá al banco terminado en ${end} cuando recibamos el formulario de impuestos.`,
    walletTax: (end: string) =>
      `Tu parte irá a la billetera terminada en ${end} cuando recibamos el formulario de impuestos.`,
    told: "También te avisamos en la bandeja del estudio.",
    finish: "Listo",
    later: "Más tarde",
  },
  // Before a way to be paid is saved.
  sure: {
    title: "¿Eres tú?",
    line: "Esto cambia a dónde va tu dinero, así que primero lo comprobamos.",
    formLine: "Este formulario dice quién cobra, así que primero lo comprobamos.",
    yoursLine: "Tu sí nos permite pagar a esta billetera, así que primero lo comprobamos.",
    password: "Tu contraseña",
    code: (end: string) => `Los 6 números que enviamos por SMS al teléfono que termina en ${end}`,
    // A phone number that may have a new owner gets no code. It goes to the email they pay with, or nowhere.
    emailCode: "Los 6 números que enviamos a tu correo",
    sent: "Enviamos tu código.",
    sentAgain: "Enviamos un código nuevo. Usa el más reciente.",
    unsent: "Ahora mismo no podemos enviarte un código por SMS. Usa tu contraseña.",
    empty: "Primero escribe tu contraseña.",
    emptyCode: "Primero escribe los 6 números.",
    checking: "Comprobando",
    failed: `No funcionó. ${connection}`,
    wrongPassword: "Esa no es tu contraseña. Inténtalo de nuevo.",
    wrongCode: "Esos números no coinciden. Inténtalo de nuevo.",
    text: "Enviarme un código por SMS",
    texting: "Enviando el SMS",
    usePassword: "Usar mi contraseña",
    noText: "No pudimos enviarte un SMS. Inténtalo de nuevo o usa tu contraseña.",
    many: "Demasiados intentos. Espera un poco e inténtalo de nuevo.",
    old: "Pasó un buen rato, así que tenemos que comprobarlo otra vez.",
    go: "Continuar",
  },
  tax: {
    title: "Formulario de impuestos",
    line: "La ley dice que lo necesitamos antes de pagarte.",
    short: taxFirst,
    where: "¿Dónde pagas impuestos?",
    us: "En Estados Unidos",
    other: "En otro lugar",
    open: "Abrir el formulario",
    form: "El formulario de impuestos",
    safe: "Ruken nunca ve tu número fiscal.",
    said: "Dónde dijiste que pagas impuestos",
    // The form came back, and nobody has said yet that it is done. Also when the company couldn't be asked.
    notDone:
      "Aún no nos han avisado de que el formulario esté listo. Si lo enviaste, vuelve un poco más tarde. Si no, ábrelo otra vez.",
    down: `El formulario no cargó. ${connection}`,
    ...money.tax,
    doneLine: "Si algo cambió, cámbialo aquí.",
    change: "Cambiar",
    keep: "Dejarlo como está",
    // A form that was opened to change a done one, and then closed or sent. Nobody tells Ruken which.
    kept: "Si no enviaste el formulario nuevo, se queda el anterior.",
    goesOn: "Tus pagos no se detienen mientras se revisa un formulario cambiado.",
  },
  // On the join page, from one maker's link.
  join: {
    from: (maker: string) => `Te unes desde el enlace de ${maker}.`,
    line: (maker: string) =>
      `Cuando pagues una membresía, la mitad de lo que sumas al fondo de los autores va a ${maker} durante 12 meses. A ti no te cuesta nada más.`,
  },
  // Open to anyone. It never holds an amount.
  split: {
    title: (studio: string) => `Cómo se reparte el dinero de ${studio}`,
    address: (handle: string) => `ruken.io/@${handle}/money`,
    line: (address: string) =>
      `Cualquiera puede ver esta página en ${address}. Cada estudio con un juego publicado y su propia página publicada tiene una. Muestra las partes, nunca las cantidades.`,
    pool: (part: string) =>
      `Primero, el ${part} va al fondo para creadores, para quienes traen jugadores con sus clips de fan y transmisiones. Lo que queda se reparte:`,
    // While the maker is under 18.
    lineFriends: (studio: string, address: string) =>
      `Por ahora, solo los amigos de ${studio} pueden ver esta página en ${address}. Cada estudio con un juego publicado y su propia página publicada tiene una. Muestra las partes, nunca las cantidades.`,
    today: `${nobodyPays} Así funcionará desde el lanzamiento.`,
    extra: "Cuando compras un extra",
    fees: feesFirst,
    ruken: "Ruken",
    play: "Cuando los miembros juegan",
    playLine:
      "La mitad de cada membresía, después de impuestos y comisiones de pago, va al fondo de los autores. La parte de cada miembro va a los juegos que jugó, según cuánto tiempo jugó cada uno.",
    fan: "Un estudio que trae a alguien nuevo a Ruken recibe la mitad de lo que ese miembro suma al fondo, durante 12 meses.",
    inside: (studio: string) => `Dentro de ${studio}`,
    member: teamMember,
  },
  inbox: {
    pool: (name: string) => `${name} quiere cambiar el fondo para creadores`,
    earned: (month: string) => `Tu pago de creador de ${month}`,
    final: (month: string) => `Se cerró tu estado de cuenta de ${month}`,
    made: (studio: string, amount: string) => `${studio} · ${amount}`,
    paid: (amount: string) => `Te enviamos ${amount}`,
    paidBank: (end: string) => `A tu banco, terminado en ${end}. Tu banco puede tardar un poco en mostrarlo.`,
    paidWallet: (end: string) => `A tu billetera USDC, terminada en ${end}`,
    bankNo: "Tu banco rechazó el pago",
    walletNo: "Tu pago no llegó a tu billetera",
    noLine: (amount: string) =>
      `Tus ${amount} están seguros con nosotros. Arréglalo y saldrán el próximo día de pago en que se te pueda pagar.`,
    noNext: "Arréglalo para que tu próximo pago pueda llegarte.",
    fix: "Arreglarlo",
    changed: "Cambió el lugar donde te pagamos",
    changedBank: (end: string) =>
      `Ahora es el banco terminado en ${end}. ¿Fue otra persona? Cambia tu contraseña ahora y luego revisa a dónde va tu dinero.`,
    changedWallet: (end: string) =>
      `Ahora es la billetera terminada en ${end}. ¿Fue otra persona? Cambia tu contraseña ahora y luego revisa a dónde va tu dinero.`,
    confirm: isItYours,
    confirmLine: "No enviamos nada ahí hasta que digas que sí.",
    tax: "Hay que corregir tu formulario de impuestos",
    taxLine: "No podemos pagarte hasta que esté bien.",
    held: (amount: string) => `${amount} en espera mientras lo revisamos`,
    heldPaid: (amount: string) => `Lo revisamos. ${amount} vuelven a lo que se te debe`,
    heldFake: (amount: string) => `Lo revisamos. ${amount} volvieron al fondo de los autores`,
    shares: (name: string) => `${name} quiere cambiar el reparto`,
    sharesLine: "Todos tienen que decir que sí",
    look: "Revisarla",
    agreed: "Todos dijeron que sí al reparto nuevo",
    agreedLine: (studio: string, day: string) => `${studio} · desde el ${day}`,
    answer: "Ruken respondió tu pregunta sobre dinero",
    about: (month: string, line: string) => `Estado de cuenta de ${month} · ${line}`,
  },
  /** A computer someone lets use their Ruken: on the page where they say yes, and what an older one is told. */
  computer: {
    reads: "También puede ver lo que ganas.",
    again: "Esta computadora aún no puede ver tu dinero. Escribe npx @ruken/cli sign-in y presiona Sí para que pueda.",
  },
  /** On the delete card, for someone who is owed money or has earned some that isn't final. Never while nobody can be paid.
   *  `money` and `cant` promise no pay: for an account on hold, held money, a debt, and a check that failed. */
  leaving: {
    owed: (amount: string) => `Te debemos ${amount}. Primero los pagamos y después eliminamos tu cuenta.`,
    earned: "Ganaste dinero que aún no hemos pagado. Primero lo pagamos y después eliminamos tu cuenta.",
    after: (day: string) =>
      `Puedes cambiar de idea antes del ${day}. Después, tus partidas guardadas, tus reseñas y todo lo que compraste se borran para siempre.`,
    noWay: "Primero agrega una forma de cobrar, o no podremos pagarte.",
    add: "Agregar una forma de cobrar",
    ifNo: "Si tu banco rechaza el pago después de eso, no podremos pagarte.",
    ifWalletNo: "Si la dirección de tu billetera está mal, no podremos pagarte.",
    taxFirst: "Primero completa tu formulario de impuestos, o no podremos pagarte.",
    tax: "Abrir el formulario",
    yoursFirst: "Primero di que tu billetera es tuya, o no podremos pagarte.",
    yours: "Revisar tu billetera",
    checkFirst: "Primero Coinflow tiene que comprobar quién eres, o no podremos pagarte.",
    check: "Abrir el formulario de Coinflow",
    // Once they have asked, only an account they keep can do any of the four.
    keepFirst: "Para hacer eso, conserva tu cuenta.",
    checking:
      "Coinflow está comprobando quién eres. Si la comprobación sale bien, primero te pagamos y después eliminamos tu cuenta.",
    // The account goes then, paid or not: nothing keeps it longer.
    wait: (days: number) =>
      `${counts(days, { one: "Pagarte puede tardar hasta # día más.", other: "Pagarte puede tardar hasta # días más." })} Después tu cuenta desaparece, aunque no hayamos podido pagarte.`,
    // For someone who is promised no pay, whose account still stays a while: for the people who share, for money we look at, or for a last pay that is on its way.
    late: (days: number) =>
      counts(days, {
        one: "Eliminar tu cuenta puede tardar hasta # día más.",
        other: "Eliminar tu cuenta puede tardar hasta # días más.",
      }),
    money: "Aquí hay dinero que no te hemos pagado.",
    cant: "Ahora mismo no podemos pagarte. Si eliminas tu cuenta, puede que no recibas este dinero.",
    young: "No podemos pagarte antes de que cumplas 18 años. Si eliminas tu cuenta, no podremos pagarte más adelante.",
    sharers: "Entonces las personas que comparten el dinero de tu estudio también dejan de ganar con él.",
  },
  // The page that stands in for Coinflow's form where the money is pretend. Real makers never see it.
  testForm: {
    title: "Formulario de prueba",
    line: "Esto ocupa el lugar de Coinflow mientras el dinero es de mentira. No escribas un banco real.",
    end: "Los últimos 4 números de un banco inventado",
    story: "Qué pasa con un pago",
    stories: { fine: "Llega", refused: "El banco lo rechaza", "back-late": "Vuelve más tarde" },
    check: "La comprobación de identidad",
    checks: { passed: "Aprobada", waiting: "Todavía comprobando", failed: "No aprobada" },
    save: "Guardar el banco",
    only: "Enviar solo la comprobación",
    leave: "Salir del formulario",
    wrong: "Escribe 4 números.",
    taxLine:
      "Esto ocupa el lugar del formulario de impuestos mientras el dinero es de mentira. No escribas un número fiscal real.",
    tax: "Qué pasa con el formulario",
    taxes: { done: "Está listo", fix: "Hay que corregirlo" },
    send: "Enviar el formulario",
  },
} satisfies MoneyPageWords;
