import { countsIn } from "../counts.ts";
import { agoIn } from "../relative-time.ts";
import type { CreatorsWords } from "./shape.ts";

// The three rules of ./en.ts hold here too: nothing says when something will happen, but for how long we keep an unlinked channel, nothing says
// or hints why a post is being checked, and nothing says that a person looks at every clip, because our AI does.
const counts = countsIn("es");
const connection = "Revisa tu Wi-Fi o tus datos e inténtalo de nuevo.";
const didntSend = "No se envió. " + connection;
const retry = "Reintentar";
const tell = "Te avisaremos en tu bandeja.";
const looks = "Nuestra IA revisa cada clip de fan antes de que otras personas lo vean.";
const length = "Los clips de fan duran de 15 a 60 segundos.";
const nobodyElse = "Nadie más puede verlo ahora mismo.";
const clips = (n: number) => counts(n, { one: "# clip", other: "# clips" });
const fanClips = (n: number) => counts(n, { one: "# clip de fan", other: "# clips de fan" });
const times = (shown: string, n: number) => `${shown} ${n === 1 ? "vez" : "veces"}`;

export const words = {
  locale: "es",
  connection,
  retry,
  loading: "Cargando",
  failed: "Esto no cargó",
  missing: "No encontramos esto.",
  limited: "Hiciste eso muchas veces. Espera un poco e inténtalo de nuevo.",
  changed: "Esto cambió desde que lo abriste. Míralo otra vez.",
  places: { twitch: "Twitch", kick: "Kick" },

  // The tile on the Studio's home. `clips` and `streams` are for while only one of the two is open.
  tile: {
    title: "Estudio de creador",
    count: fanClips,
    linked: (places: string) => `Conectado: ${places}`,
    both: "Twitch y Kick",
    /** After how many there are. */ waiting: "esperando revisión",
    empty: {
      both: "Publica clips de juegos que te encantan y muestra tus transmisiones de Twitch o Kick.",
      clips: "Publica clips de juegos que te encantan.",
      streams: "Muestra tus transmisiones de Twitch o Kick.",
    },
    post: "Publicar un clip de fan",
    link: "Conectar tu transmisión",
  },

  home: {
    title: "Estudio de creador",
    studio: "Volver a Estudio",
    studioName: "Estudio",
    back: "Volver al estudio de creador",
    post: "Publicar un clip de fan",
    clips: "Tus clips de fan",
    streams: "Tus transmisiones",
    /** Links one. */ link: "Conectar",
    none: "Aún no hay clips de fan",
    noneLine: "Publica un clip de un juego que te encanta. Aparece en el feed con tu nombre.",
    streamsLine:
      "Transmite en vivo en Twitch o Kick mientras juegas un juego de Ruken, y la gente verá tu transmisión en el feed.",
    live: (place: string) => `Estás en vivo en ${place}`,
    liveLine: (game: string) => `Jugando ${game}. La gente ve tu transmisión en el feed y en la página del juego.`,
    see: "Verla",
    // Live there, and not here. The reasons are what they can change, and nothing else. All but `game` are words of `CreatorChannel.answer`.
    notHere: (place: string) => `En vivo en ${place}, pero no en Ruken`,
    notHereWhy: {
      game: "No estás jugando un juego de Ruken que permita transmisiones, así que la tuya no aparece en Ruken.",
      grown_ups: "Tu transmisión está marcada como no apta para todos, así que no aparece en Ruken.",
      unsure: "No podemos saber si tu transmisión es apta para todos, así que no aparece en Ruken.",
    },
    how: "Juega en Ruken mientras transmites, y tu transmisión aparecerá aquí.",
  },

  // Where one of your clips stands. The keys are `data-post`. Beside `checking` the page says nothing else, whatever it is checked for.
  state: {
    draft: "Sin terminar",
    making: "Preparándolo",
    failed: "No funcionó",
    waiting: "Esperando revisión",
    shown: "En el feed",
    "sent-back": "Devuelto",
    "asked-again": "Otra revisión pedida",
    "taken-down": "Retirado",
    hidden: "Oculto",
    checking: "Estamos revisando este clip",
  },
  why: {
    sexual: { what: "Muestra o dice algo sexual.", fix: "Quita esa parte y envíalo otra vez." },
    violence: { what: "Es demasiado sangriento o cruel.", fix: "Quita esa parte y envíalo otra vez." },
    hateful: {
      what: "Es cruel o incita al odio.",
      fix: "Los clips de fan son para todos. Quita esa parte y envíalo otra vez.",
    },
    scam: { what: "Parece una estafa o pide contraseñas.", fix: "Quita esa parte y envíalo otra vez." },
    private_info: {
      what: "Comparte datos privados de alguien.",
      fix: "Quita los nombres, números y direcciones, y envíalo otra vez.",
    },
    not_for_kids: {
      what: "No es apto para niños.",
      fix: "Los clips de fan son para todos. Quita esa parte y envíalo otra vez.",
    },
    other_game: {
      what: "No es el juego que elegiste.",
      fix: "Elige un clip de este juego o publica el tuyo en el juego correcto.",
    },
    unsure: { what: "Este clip nos dejó dudas.", fix: "Prueba con otra parte de tu video." },
    music: {
      what: "Tiene música que no podemos usar.",
      fix: "Quita la canción o usa música hecha por ti, y envíalo otra vez.",
    },
    copied: { what: "Es el video de otra persona.", fix: "Publica solo videos hechos por ti." },
    blurry: { what: "Se ve demasiado borroso.", fix: "Envía uno más nítido." },
    shows_you: {
      what: "Muestra quién eres.",
      fix: "Que no aparezcan tu cara, tu nombre completo ni tu escuela, y envíalo otra vez.",
    },
    other: { what: "No cumple nuestras reglas.", fix: "Prueba con otro clip." },
  },
  // Why one couldn't be made. The keys are the database's FanClipFailure. Only `ours` is our fault.
  broke: {
    too_short: `Es demasiado corto. ${length}`,
    too_long: `Es demasiado largo. ${length}`,
    too_slow: "Este clip tardó demasiado en prepararse. Prueba con otro.",
    unreadable: "No podemos abrir este video. Guárdalo otra vez como video y elígelo.",
    ours: "No pudimos preparar este clip. Inténtalo de nuevo.",
  },

  // One of your clips, on its own page and as a row of the list.
  clip: {
    back: "Tus clips de fan",
    of: (game: string) => `Clip de fan de ${game}`,
    by: (maker: string) => `de ${maker}`,
    play: "Reproducir tu clip",
    noSound: "Este clip no tiene sonido.",
    sent: (ago: string) => `Enviado ${ago}`,
    tell,
    looks,
    draft: "Sigue donde lo dejaste.",
    goOn: "Seguir",
    sentBack: "Por qué lo devolvimos",
    takenDown: "Por qué lo retiramos",
    pickAnother: "Elegir otro video",
    // Under Hidden. `game` is one sentence for a game that is off, a maker who takes no clips, a game for older players and a block, so nobody
    // can tell from it that they were blocked. `else` is for every other reason that isn't theirs to know.
    hidden: {
      game: (game: string) =>
        `${game} no muestra tu clip ahora mismo, así que nadie más lo ve. Si eso cambia, vuelve solo.`,
      ready: "Estamos preparando tu clip otra vez. " + nobodyElse,
      else: nobodyElse,
    },
    // How often, and never who.
    watched: (shown: string, n: number) => `Visto ${times(shown, n)}`,
    tapped: (shown: string, n: number) => `Tocaron Jugar ${times(shown, n)}`,
    likes: (shown: string) => `${shown} me gusta`,
    see: "Verlo en el feed",
    share: "Compartir",
    remove: "Eliminar clip",
    removed: "Clip eliminado",
    notRemoved: "No se eliminó. " + connection,
    // The shared appeal card opens for a sent-back upload or a takedown.
    askAgain: "Pedir otra revisión",
    dontAgree: "¿No estás de acuerdo?",
  },

  post: {
    title: "Publicar un clip de fan",
    at: (n: number, of: number) => `${n} de ${of}`,
    back: "Atrás",
    next: "Siguiente",
    toGame: "Volver al juego que elegiste",
    toClip: "Volver a tu clip",
    signIn: "Inicia sesión para publicar un clip de fan",
    age: "Primero dinos tu fecha de nacimiento",
    young: "Podrás publicar clips de fan cuando tengas 18 años.",
    // A staff pause and an unavailable check. Say when to try again without promising a reopening date.
    closed: "Por ahora no se pueden publicar clips de fan.",
    rest: "Los clips de fan están en pausa. Inténtalo de nuevo mañana.",
    limit: {
      going: (n: number) =>
        counts(n, {
          one: "Tienes # clip en camino. Espera a que esté listo y publica el siguiente.",
          other: "Tienes # clips en camino. Espera a que uno esté listo y publica el siguiente.",
        }),
      hour: (n: number) => `Publicaste ${clips(n)} en la última hora. Descansa un poco y publica el siguiente.`,
      day: (n: number) => `Hoy publicaste ${clips(n)}. Inténtalo de nuevo mañana.`,
      everyone: "Hoy llegaron muchos clips. Inténtalo de nuevo mañana.",
      kept: (n: number) => `Tienes ${fanClips(n)}, y es el máximo que puedes guardar. Elimina uno para publicar otro.`,
    },
    game: {
      title: "¿Qué juego es?",
      search: "Buscar juegos",
      hint: "Busca el juego de tu clip.",
      none: (typed: string) => `No hay ningún juego llamado “${typed}”. Revisa cómo está escrito.`,
      failed: "La búsqueda no funcionó. " + connection,
      played: "Juegos que jugaste",
      off: "Clips de fan desactivados",
      isOff: (game: string) => `${game} no acepta clips de fan`,
      isOffLine: (maker: string) => `${maker} desactivó los clips de fan en este juego.`,
      // For a block and for a game they are too young for. It never says which.
      no: "No puedes publicar un clip de este juego",
      another: "Elegir otro juego",
    },
    file: {
      title: (game: string) => `Agrega tu clip de ${game}`,
      again: (game: string) => `Elige un clip nuevo de ${game}`,
      againLine: "Tu texto se queda. El clip nuevo ocupa el lugar del anterior.",
      line: "Un video editado, de tu teléfono o computadora, de 15 a 60 segundos. Vertical u horizontal. Sin canciones que no sean tuyas.",
      pick: "Elegir un video",
      another: "Elegir otro video",
      sending: "Enviando tu clip",
      part: (percent: string) => `${percent} enviado`,
      stop: "Detener",
      stopped: "Lo detuviste, así que no se envió nada.",
      failed: "No se envió",
      failedLine: connection,
      ready: "Listo",
      shape: { upright: "Vertical", wide: "Horizontal" },
      about: (shape: string, time: string) => `${shape} · ${time}`,
      // How long it is comes in as minutes and seconds, and a 0 isn't said.
      is: (minutes: number, seconds: number) =>
        `Dura ${[minutes !== 0 && counts(minutes, { one: "# minuto", other: "# minutos" }), (minutes === 0 || seconds !== 0) && counts(seconds, { one: "# segundo", other: "# segundos" })].filter(Boolean).join(" y ")}`,
      tooLong: `${length} Recórtalo y elígelo otra vez.`,
      tooShort: `${length} Elige uno más largo.`,
      unreadable: "No podemos abrir este video",
      unreadableLine: "Guárdalo otra vez como video desde tu teléfono o editor y elígelo.",
      tooBig: "Este video pesa demasiado",
      tooBigLine: (most: string) =>
        `Los clips de fan pueden pesar hasta ${most}. Hazlo más corto o más ligero e inténtalo de nuevo.`,
      // Only in a preview, never on the live site.
      sample: "Aquí solo se pueden enviar los clips de muestra de Ruken.",
      daily: "Hoy agregaste 5 videos a este clip. Inténtalo de nuevo mañana.",
      total: "Agregaste 20 videos a este clip. Elimínalo y empieza uno nuevo.",
    },
    say: {
      title: "Di algo, si quieres",
      hint: "Lo que hiciste o un consejo",
      seen: "La gente ve esto con tu clip.",
      left: (n: string, of: string) => `${n} de ${of} letras`,
      most: (of: string) => `Hasta ${of} letras.`,
      preview: "Así se ve en el feed",
      yours: "Publica solo lo que hiciste y puedes compartir.",
      // Under 18. The first is what others see, and the second only while creators can earn.
      young: "Los demás ven tu apodo con el clip, y ninguna foto tuya.",
      money: "Si este clip gana dinero, no podemos pagarte antes de que cumplas 18 años.",
      wait: "Tu clip todavía se está enviando. Deja esta página abierta.",
      send: "Enviar a revisión",
      sending: "Enviando…",
      failed: didntSend,
    },
    sent: { title: "Enviado a revisión", line: `${looks} ${tell}`, another: "Publicar otro" },
  },

  // Linking Twitch or Kick. What they read before they go there is what they say yes to.
  channel: {
    preview: {
      title: (place: string) => `Probar a conectar ${place}`,
      line: "Elige un canal de mentira. Esto se queda en Ruken.",
      no: "Decir que no",
      down: "Probar una caída",
    },
    title: "Conecta tu canal",
    line: "Mostramos tu transmisión en vivo en Ruken, junto al juego que juegas, con tu nombre y cuántas personas la ven.",
    sees: "Solo vemos tu nombre ahí, si estás en vivo, el título de tu transmisión y cuántas personas la ven. No podemos publicar ni cambiar nada.",
    link: (place: string) => `Conectar ${place}`,
    opens: (place: string) => `Abre ${place} para que aceptes`,
    young: "Podrás conectar una transmisión cuando tengas 18 años.",
    asking: (place: string) => `Acepta en ${place}. Te esperamos aquí.`,
    cancel: "Cancelar",
    linked: (place: string) => `${place} conectado`,
    unlinked: (place: string) => `${place} desconectado`,
    is: {
      none: "Sin conectar",
      linked: "Conectado",
      "on-air": "En vivo ahora",
      "not-here": "En vivo, no en Ruken",
      stopped: "No se muestra",
    },
    // Why nothing was linked.
    wrong: {
      failed: (place: string) =>
        `${place} no se conectó. Revisa tu Wi-Fi o tus datos, inténtalo de nuevo y acepta en ${place}.`,
      said_no: (place: string) => `No aceptaste en ${place}, así que no se conectó nada.`,
      stale: (place: string) => `Eso tardó demasiado. Presiona Conectar ${place} otra vez.`,
      taken: (place: string) =>
        `Esa cuenta de ${place} está conectada a otro miembro. Inicia sesión en ${place} con la tuya e inténtalo de nuevo.`,
      down: (place: string) => `${place} no responde. Inténtalo de nuevo más tarde.`,
      kept: (place: string) => `Ahora mismo no puedes conectar esa cuenta de ${place}.`,
    },
    gone: (place: string) => `Ya no encontramos tu cuenta de ${place}. Conéctala otra vez.`,
    // None of their streams show. `reported` is while a person has to look, and `off` once one of their streams was taken down or is being checked: it says no more than that.
    reported: "Alguien denunció tu transmisión, así que una persona la revisa primero.",
    off: "Tus transmisiones no aparecen en Ruken ahora mismo.",
    offLine: tell,
    unlink: {
      go: "Desconectar",
      ask: (place: string) => `¿Desconectar ${place}?`,
      line: "Tus transmisiones dejan de aparecer en Ruken. Puedes conectarlo otra vez cuando quieras.",
      keeps:
        "Lo ocultamos ahora y lo eliminamos después de 7 días. Si una persona todavía tiene que revisar una transmisión tuya, lo guardamos hasta que lo haga.",
      stay: "Dejarlo conectado",
      failed: (place: string) => `${place} no se desconectó. ${connection}`,
    },
  },

  // A post in the feed, on its own address and in the lists of what you liked, saved and reposted.
  feed: {
    fanClip: "Clip de fan",
    live: "EN VIVO",
    liveNow: "En vivo ahora",
    more: "más",
    less: "menos",
    who: (name: string) => `Página de ${name}. Esto lo hizo ${name}. No es del autor del juego.`,
    watching: (shown: string) => `${shown} mirando`,
    watchingSaid: (shown: string, n: number) =>
      `En vivo ahora, ${shown} ${n === 1 ? "persona mirando" : "personas mirando"}`,
    ago: agoIn("es", "hace un momento"),
    was: (name: string, place: string) => `${name} transmitió en vivo en ${place}`,
    ended: (ago: string) => `terminó ${ago}`,
    watch: "Ver aquí",
    watchOn: (place: string) => `Ver en ${place}`,
    openOn: (place: string) => `Abrir en ${place}`,
    // What a shared link shows. Never whose it is.
    preview: { clip: "Un clip de fan en Ruken", stream: "Una transmisión en vivo en Ruken" },
    // Under More. Both of the last two are one press: it hides everything they post from this person's feed.
    report: { clip: "Denunciar este clip", stream: "Denunciar esta transmisión" },
    notForMe: "No me interesa",
    stop: {
      clip: (name: string) => `Dejar de ver los clips de ${name}`,
      stream: (name: string) => `Dejar de ver las transmisiones de ${name}`,
    },
    stopLine: "Sus clips y transmisiones no aparecerán en tu feed.",
    stopped: (name: string) => `No verás los clips ni las transmisiones de ${name} en tu feed.`,
    gone: "Esto ya no está publicado.",
  },

  // Watch here. Nothing of Twitch's loads before the first press.
  viewer: {
    title: (name: string) => `${name}, en vivo`,
    on: (place: string) => `En vivo en ${place}`,
    wasOn: (place: string) => `Estuvo en vivo en ${place}`,
    back: "Volver al feed",
    first: (place: string) => `${place} reproduce esto, y puede guardar cookies en tu dispositivo.`,
    loading: "Cargando la transmisión",
    narrow: "Gira tu teléfono de lado para verla aquí.",
    wont: "Esta transmisión no se reproduce",
    wontLine: connection,
    over: (name: string) => `Terminó la transmisión de ${name}`,
    overLine: (game: string) => `Gracias por mirar. ${game} está a un toque.`,
    play: (game: string) => `Jugar ${game}`,
  },

  // The rest of the card is `report`, in ../es.ts, without its last line. `child` hides the post until a person has looked, and the card doesn't say so.
  report: {
    clip: "Denunciar este clip de fan",
    stream: "Denunciar esta transmisión",
    aboutClip: (name: string, game: string) => `Clip de fan de ${name} · del juego ${game}`,
    aboutStream: (name: string, place: string, game: string) => `${name}, en vivo en ${place} · jugando ${game}`,
    // The keys are the words of `CreatorReport.reason`.
    reasons: {
      clip: {
        other_game: "No es este juego",
        child: "Podría hacer daño a un menor",
        not_for_kids: "No es apto para niños",
        hateful: "Es cruel o incita al odio",
        scam: "Es una estafa o pide contraseñas",
        copied: "Es el clip de otra persona",
        other: "Otra cosa",
      },
      stream: {
        other_game: "No es este juego",
        child: "Podría hacer daño a un menor",
        not_for_kids: "No es apto para niños",
        hateful: "Es cruel o incita al odio",
        scam: "Es una estafa o pide contraseñas",
        copied: "Es la transmisión de otra persona",
        other: "Otra cosa",
      },
    },
    // Their first report was answered, and they say a second time that it could harm a child.
    told: "Ya nos dijiste que esto podría hacer daño a un menor. Lo estamos revisando.",
    secret: "Nunca le decimos que fuiste tú.",
    there: (place: string) => `Denunciarla también en ${place}`,
    thereLine: (place: string) => `Solo ${place} puede terminar una transmisión.`,
  },

  // On a game's page. `both`, `clips` and `streams` are as on the tile above.
  game: {
    title: { both: "Clips de fan y transmisiones", clips: "Clips de fan", streams: "Transmisiones en vivo" },
    none: "Aún no hay clips de fan",
    first: "Publica el primero.",
    noStreams: "Nadie está en vivo ahora mismo.",
    post: "Publicar un clip de fan",
    mine: {
      both: "Los clips de fan y las transmisiones están activados en tu juego.",
      clips: "Los clips de fan están activados en tu juego.",
      streams: "Las transmisiones en vivo están activadas en tu juego.",
    },
    mineOff: {
      both: "Los clips de fan y las transmisiones están desactivados en tu juego.",
      clips: "Los clips de fan están desactivados en tu juego.",
      streams: "Las transmisiones en vivo están desactivadas en tu juego.",
    },
    change: "Cambiar",
  },

  // On someone's page. `own` is what they read on their own.
  profile: {
    clips: "Clips de fan",
    streams: "Transmisiones",
    noClips: "Aún no hay clips de fan",
    noClipsLine: "Los clips de fan aparecen aquí.",
    live: (place: string) => `En vivo en ${place}`,
    playing: (game: string) => `Jugando ${game}`,
    notLive: "Ahora mismo no está en vivo",
    opens: (place: string) => `Abre ${place}`,
    own: {
      row: "Estudio de creador",
      rowLine: "Tus clips de fan",
      none: "Aún no hay transmisiones conectadas",
      noneLine: "Conecta Twitch o Kick para mostrarlas aquí.",
      link: "Conectar Twitch o Kick",
      change: "Conectar o desconectar",
      line: "Las transmisiones de juegos de Ruken aparecen en el feed mientras están en vivo.",
    },
    mute: "Oculta sus clips de fan y transmisiones de tu feed.",
    muted: "Sus clips de fan y transmisiones no aparecerán en tu feed.",
  },

  // The card on a game's page in Studio. One switch does both, and while only one is open its words speak of nothing else.
  maker: {
    title: "En el feed",
    music: "Desactívalo si la música de tu juego no se puede compartir.",
    up: (n: number) =>
      n === 0 ? "Aún no hay ninguno." : counts(n, { one: "Hay # clip publicado.", other: "Hay # clips publicados." }),
    away: (game: string) => `Oculto mientras ${game} está fuera de Ruken.`,
    off: "Desactivar",
    stay: "Dejar activado",
    failed: "No se guardó. " + connection,
    both: {
      title: "Clips de fan y transmisiones",
      on: (game: string) =>
        `Los miembros pueden publicar clips de ${game} y transmitirlo. Nuestra IA revisa cada clip primero.`,
      isOff:
        "Desactivado. Los clips de fan están ocultos y las transmisiones no aparecen. Actívalo y volverán a verse.",
      ask: "¿Desactivar los clips de fan y las transmisiones?",
      hidden: (n: number) =>
        `Desactivado. ${counts(n, { one: "El clip está oculto", other: "Los # clips están ocultos" })} y las transmisiones no aparecen. Actívalo y volverán a verse.`,
      line: (game: string) =>
        `Nadie podrá publicar clips nuevos de ${game}, los que ya están publicados se ocultan y sus transmisiones dejan de aparecer. Actívalo cuando quieras y volverán a verse.`,
    },
    clips: {
      title: "Clips de fan",
      on: (game: string) => `Los miembros pueden publicar clips de ${game}. Nuestra IA revisa cada uno primero.`,
      isOff: "Desactivado. Los clips de fan están ocultos. Actívalo y volverán a verse.",
      ask: "¿Desactivar los clips de fan?",
      line: (game: string) =>
        `Nadie podrá publicar clips nuevos de ${game}, y los que ya están publicados se ocultan. Actívalo cuando quieras y volverán a verse.`,
    },
    streams: {
      title: "Transmisiones en vivo",
      on: (game: string) => `Los miembros pueden transmitir ${game} en Twitch o Kick, y se muestra en Ruken.`,
      isOff: "Desactivado. Las transmisiones no aparecen. Actívalo y volverán a verse.",
      ask: "¿Desactivar las transmisiones en vivo?",
      line: (game: string) =>
        `Las transmisiones de ${game} dejan de aparecer en Ruken. Actívalo cuando quieras y volverán a verse.`,
    },
    // To every maker with a game, before anybody can post.
    told: {
      title: "Llegan los clips de fan a tus juegos",
      line: "Los miembros podrán publicar clips cortos de tus juegos. Está activado en cada juego, y puedes desactivarlo en la página del juego en Estudio.",
    },
  },

  // A row in the inbox. The keys are the words of `CreatorNotice.kind`. The reason under one that was sent back or taken down is `why`, and under one that failed it is `broke`.
  // `streams_stopped` never says why. There is no row for a clip that is hidden, or shows again: its page says so, in `clip.hidden`.
  notice: {
    shown: "Tu clip de fan está en el feed.",
    sent_back: "No pudimos poner tu clip de fan en el feed.",
    failed: "No pudimos usar tu clip de fan.",
    taken_down: "Retiramos tu clip de fan.",
    streams_stopped: "Tus transmisiones no aparecen en Ruken ahora mismo.",
    streams_on: "Tus transmisiones vuelven a aparecer en Ruken.",
    of: (game: string) => `Tu clip de ${game}`,
  },
} satisfies CreatorsWords;
