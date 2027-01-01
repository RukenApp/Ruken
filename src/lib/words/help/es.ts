import { words as maker } from "../maker/es.ts";
import { words as joining } from "../joining/es.ts";
import type { HelpWordsShape } from "./shape.ts";

const clips = [maker.studio.play, maker.media.clipsFull, maker.media.types, maker.media.videoSize, maker.media.rules];
const code = "Ruken nunca te pide tu código. No lo compartas con nadie.";
const signIn = { label: "Iniciar sesión", href: "/sign-in" };
const studio = { label: "Abrir Estudio", href: "/make" };
const settings = { label: "Abrir Ajustes", href: "/settings" };
const first = "Ruken es donde la gente encuentra juegos web y los juega. Así puedes poner el tuyo.";
const record = "Juega tu juego mientras tu teléfono o computadora graba.";

export const words = {
  locale: "es",
  privacy: "Leer lo que guardamos sobre ti",
  title: "¿Cómo podemos ayudarte?",
  search: "Buscar en Ayuda",
  often: "Preguntas frecuentes",
  none: "No encontramos nada con eso",
  reset: "Volver a los temas",
  more: "Más sobre esto",
  topics: {
    "signing-in": "Iniciar sesión",
    playing: "Jugar",
    buying: "Compras y membresía",
    making: "Crear juegos",
    safety: "Tu seguridad",
  },
  pay: "Ver cómo cobran los autores",
  home: "Ir a Ayuda",
  missing: "No encontramos esa respuesta",
  moved: "Puede que haya cambiado de lugar. Busca en Ayuda o elige un tema.",
  /** Only where the help chat is open. */
  ask: {
    title: "¿Sigues sin resolverlo?",
    line: "Pregunta a Ruken. Nuestro asistente responde primero, y una persona sigue si la necesitas.",
    button: "Preguntar a Ruken",
  },
  changed: (day: string) => "Última actualización: " + day,
  answers: {
    acode: {
      title: "No me llegó el código",
      lines: [
        "Comprueba que el correo sea correcto.",
        "Si te lo enviamos por correo, busca en el correo no deseado o spam.",
        "Toca Enviar otra vez.",
      ],
      note: code,
      action: signIn,
    },
    aforgot: {
      title: "Olvidé mi contraseña",
      lines: [
        "En Iniciar sesión, toca ¿Olvidaste tu contraseña?",
        "Escribe tu correo y te enviamos un código.",
        "Escribe el código y elige una contraseña nueva.",
      ],
      note: code,
      action: signIn,
    },
    atries: {
      title: "Dice que hubo demasiados intentos",
      lines: [
        "Espera un poco e inténtalo de nuevo.",
        "Antes de enviar un código, comprueba que el correo sea correcto.",
      ],
      note: "Así tu cuenta está a salvo de quien intente adivinar.",
      action: signIn,
    },
    anewnum: {
      title: "Tengo un número de teléfono nuevo",
      lines: [
        "Usa un teléfono o una computadora donde tu sesión siga abierta.",
        "Abre Ajustes y luego Número de teléfono.",
        "Escribe tu contraseña, luego tu número nuevo y el código que le enviamos por SMS.",
      ],
      note: "También enviamos un SMS a tu número anterior para avisar del cambio.",
      action: settings,
    },
    anemail: {
      title: "Iniciar sesión con mi correo",
      lines: [
        "Abre Ajustes y luego Correo.",
        "Escribe tu contraseña, luego tu correo y el código que le enviamos.",
        "Desde entonces, inicia sesión con tu correo.",
      ],
      note: "¿Te uniste con un número de teléfono? En Iniciar sesión, toca primero Me uní con un número de teléfono. Luego agrega tu correo.",
      action: settings,
    },
    "account-paused": {
      title: "Mi cuenta está en pausa",
      lines: [
        "Por ahora no puedes usar tu cuenta. Abre Ruken para ver el motivo y el día en que termina la pausa.",
        "Ese día se abre sola otra vez. No tienes que hacer nada.",
        "Lo que hiciste se queda donde está.",
        "¿Crees que nos equivocamos? Toca Pídenos otra revisión.",
      ],
    },
    "get-into-ruken": {
      title: "¿Cómo entro en Ruken?",
      lines: [
        "Ruken está en beta privada, así que necesitas una invitación para crear una cuenta.",
        "Toca Unirme a la lista de espera y deja tus datos. Te enviamos una invitación cuando te toque.",
        "¿Tienes una invitación? Abre su enlace y regístrate ahí.",
        "Mientras esperas, puedes ver los clips del feed.",
      ],
      action: { href: "/sign-up", label: "Unirme a la lista de espera" },
    },
    "report-something": {
      title: "¿Cómo denuncio algo?",
      lines: [
        "Un juego: abre su página y toca Denunciar este juego. Mientras juegas, abre el menú y toca Informar de un problema.",
        "Una página: ábrela, toca Más y luego Denunciar esta página.",
        "Elige qué está mal y toca Enviar denuncia.",
        "Nunca le decimos a nadie quién hizo una denuncia.",
        "¿No tienes cuenta? También puedes escribirnos con el botón de abajo.",
      ],
      note: "Si alguien está en peligro ahora mismo, llama primero al número de emergencias de tu país.",
      action: { href: "/contact", label: "Contacta con Ruken" },
    },
    "block-someone": {
      title: "¿Cómo bloqueo o silencio a alguien?",
      lines: [
        "Abre su página y toca Más.",
        "Toca Bloquear, o Silenciar si solo quieres ver menos de esa persona. No se le avisa.",
        "Para deshacerlo, abre Ajustes y luego Personas.",
      ],
    },
    "got-a-warning": {
      title: "Recibí una advertencia",
      lines: [
        "Una advertencia significa que algo que publicaste rompió las reglas de la casa. Nuestro aviso dice qué y por qué.",
        "Todavía no hay nada en pausa. La próxima vez, tu cuenta queda en pausa 7 días, y después 30. Luego se puede cerrar para siempre.",
        "Cada una deja de contar después de un año.",
        "¿Crees que nos equivocamos? Toca Pídenos otra revisión en el aviso. Puedes hacerlo una vez.",
      ],
      action: { href: "/rules", label: "Leer las reglas de la casa" },
    },
    "delete-my-account": {
      title: "¿Cómo elimino mi cuenta?",
      lines: [
        "Abre Ajustes y toca Eliminar mi cuenta.",
        "Tienes 14 días para cambiar de opinión. Inicia sesión antes de que terminen para conservarla.",
        "Después, tu cuenta desaparece para siempre y no podemos recuperarla.",
      ],
      action: settings,
    },
    astart: {
      title: "Un juego no empieza",
      lines: ["Revisa tu Wi-Fi o tus datos.", "Toca Reintentar.", "Si aún no empieza, toca Avisar al autor."],
      action: { href: "/feed", label: "Ir al feed" },
    },
    "not-out-yet": {
      title: "¿Cómo juego a algo que aún no ha salido?",
      lines: [
        "Su página dice cuándo sale. Toca «Lista de deseos» y te avisaremos cuando salga.",
        "Algunos autores dejan probar su juego antes. Si ves «Pedir ser tester», tócalo. Si te eligen, te avisaremos y jugarás antes que nadie.",
        "Todo lo que agregaste a tu lista de deseos o pediste probar está en tu Biblioteca de juegos, en Tú.",
      ],
    },
    apad: {
      title: "¿Cómo uso un control?",
      lines: [
        "Conéctalo a tu teléfono, tableta o computadora.",
        "Presiona cualquier botón. Un anillo muestra lo que vas a elegir.",
        "Presiona el botón pequeño con el dibujo de un control para ver qué hace cada botón.",
      ],
    },
    "what-does-ruken-cost": {
      title: "¿Cuánto cuesta Ruken?",
      lines: [joining.beta, joining.price],
      action: { href: "/join", label: joining.title },
    },
    mblack: {
      title: "Mi juego muestra una pantalla negra",
      lines: [
        "Abre Estudio y luego tu juego. En Primero pruébalo, toca Jugarlo.",
        "Comprueba que index.html esté directamente en la carpeta que elegiste, no en otra dentro de ella.",
        "Revisa los nombres de archivo en index.html. Quita la barra del inicio de los nombres como /game.js.",
      ],
      action: studio,
    },
    msent: {
      title: "¿Por qué me devolvieron el juego?",
      lines: [
        "Abre Estudio y luego tu juego. La nota dice qué hay que arreglar.",
        "Arregla lo que está marcado en rojo.",
        "Vuelve a tu juego y toca Enviarlo otra vez.",
      ],
      action: studio,
    },
    "why-we-check-games": {
      title: maker.rooms.whyCheck,
      lines: [
        "Una persona juega cada juego antes de que salga. Queremos que los jugadores reciban el juego que vieron en su página.",
        "Comprobamos que empieza, que es un juego, que coincide con su página y que no hay nada que las condiciones prohíban.",
        "Para un juego nuevo, mira en Estudio el próximo día de respuestas. " + maker.checks.decisions,
        "Abre tu juego en Estudio para ver cómo le fue. Si lo aceptamos, puede publicarse. Si lo devolvemos, te decimos por qué para que lo arregles y lo envíes otra vez.",
      ],
      action: studio,
    },
    // Only where somebody can be paid (src/features/pages/help/articles.ts).
    mpaid: {
      title: "¿Cuándo me pagan?",
      lines: [
        "Una vez al mes, a partir del día 15, por el mes anterior. Si los bancos están cerrados ese día, pagamos a partir del siguiente día en que abran.",
        "Agrega un banco o una billetera USDC antes del día 10, en Estudio, en Dinero. La primera vez también hay una comprobación de identidad y un formulario de impuestos.",
        "Pagamos cuando se te deban US$25. Hasta entonces, tu dinero espera y se va sumando.",
        "Tu estado de cuenta muestra de dónde vino el dinero, línea por línea.",
      ],
      note: "Aún no podemos pagar a menores de 18 años. Su dinero está seguro.",
      action: { label: "Abrir Dinero", href: "/studio/money" },
    },
    "how-the-feed-works": {
      title: "Cómo funciona el feed",
      lines: ["Así elige Ruken los juegos que ves."],
    },
    "get-your-game-on-ruken": { title: "Pon tu juego en Ruken", lines: [first], action: studio },
    "try-it-early": {
      title: "Deja que prueben mi juego antes",
      lines: [
        "En «¿Cuándo se puede jugar?», elige «El día que yo elija». Primero revisamos tu juego, y ese día sale solo.",
        "Hasta entonces, abre Estudio, luego tu juego y luego Testers. Envía el enlace o deja que los jugadores lo pidan.",
        "Cuando alguien lo pida, responde ahí. Avisamos a las personas a las que les digas que sí.",
        "La prueba termina en cuanto sale tu juego.",
      ],
      action: studio,
    },
    github: {
      title: "Pon tu juego en GitHub",
      lines: ["GitHub es un sitio web gratis que guarda los archivos de tu juego. Ruken copia tu juego desde ahí."],
      action: { href: "https://github.com/new", label: "Crear un repositorio en GitHub" },
    },
    "ruken-kit": {
      title: "Pausa y silencia tu juego con Ruken",
      lines: [
        "El kit de Ruken es un script pequeño. Le dice a tu juego cuándo parar y cuándo quitar el sonido.",
        "Pon la primera línea de abajo en index.html, antes del script de tu juego.",
        "Pon las otras líneas en tu juego y completa lo que lo para y lo que quita el sonido.",
        "Abre Estudio y luego tu juego. En Primero pruébalo, toca Jugarlo. Pon la pausa: tu juego debería pararse.",
      ],
      note: "Tu juego funciona aunque el kit no cargue.",
      action: studio,
    },
    terminal: {
      title: "Envía tu juego desde una terminal",
      lines: [
        "Instala Node 22 o una versión más nueva desde nodejs.org. Es gratis.",
        "Ejecuta la primera línea de abajo. Se abre tu navegador. Pulsa Sí una sola vez.",
        "Ejecuta la segunda línea con el nombre de tu juego. Te responde con su dirección en Ruken.",
        "Ejecuta la tercera línea con esa dirección y tu propio archivo .zip. index.html debe estar directamente en él.",
        "Ejecuta npx @ruken/cli help all para ver todo lo demás que puedes hacer desde una terminal.",
      ],
      note: "Puedes quitarle el acceso a una computadora cuando quieras en ruken.io/me/computers.",
      action: studio,
    },
    "record-screen": { title: "Graba tu pantalla", lines: [record, ...clips] },
    // The engines' own menu names stay in English.
    "web-game": {
      title: "Pon un juego web en Ruken",
      lines: [
        "¿Lo hiciste con Three.js, PixiJS, Phaser o tu propio código? Compila tu proyecto. En muchos proyectos el comando es npm run build.",
        "Abre la carpeta que crea, que muchas veces se llama dist. Comprueba que index.html esté directamente en ella.",
        'Mira dentro de index.html. Los nombres de archivo no deben empezar con una barra. Con Vite, pon base: "./" en vite.config.js y compila otra vez.',
      ],
      action: studio,
    },
    godot: {
      title: "Pon un juego de Godot en Ruken",
      lines: [
        "En Godot 4, abre Project y luego Export. Presiona Add y elige Web. Si Godot pide plantillas de exportación, deja que las descargue.",
        "Deja desactivados Thread Support y Extensions Support.",
        "Presiona Export Project. Crea una carpeta nueva y vacía, y guarda ahí el juego como index.html. No cambies los nombres de los archivos después.",
      ],
      action: studio,
    },
    unity: {
      title: "Pon un juego de Unity en Ruken",
      lines: [
        "En Unity 6, abre File y luego Build Profiles. Elige Web y presiona Switch Platform. En versiones anteriores, son Build Settings y WebGL.",
        "¿No aparece Web? Abre Unity Hub y agrega Web Build Support a tu versión de Unity.",
        "Presiona Build y elige una carpeta nueva y vacía. Unity pone ahí index.html, Build y TemplateData. Mantenlos juntos.",
      ],
      action: studio,
    },
    gamemaker: {
      title: "Pon un juego de GameMaker en Ruken",
      lines: [
        "En GameMaker, presiona el botón de destino, arriba a la derecha, y elige HTML5. El que se llama GX es distinto y no funciona aquí.",
        "Abre Build y luego Create Executable. Guárdalo como zip.",
        "Abre el zip y saca todo a una carpeta nueva y vacía. Comprueba que index.html esté en ella.",
      ],
      action: studio,
    },
    bevy: {
      title: "Pon un juego de Bevy en Ruken",
      lines: [
        "Los juegos de Bevy se compilan para la web con Bevy CLI, una herramienta hecha por la comunidad de Bevy. Instálala primero.",
        "Abre una terminal en la carpeta de tu juego y ejecuta el comando de abajo.",
        "Tu juego está en target/bevy_web, dentro de una carpeta con su nombre. Comprueba que index.html esté directamente en ella.",
      ],
      action: studio,
    },
    unreal: {
      title: "Pon un juego de Unreal en Ruken",
      lines: [
        "Necesitas Unreal Engine 5.9 o más reciente, en Windows. Su versión web es nueva. Primero configúrala con la guía de Epic, que está en el enlace de abajo.",
        "¿Lo hiciste solo con Blueprints? Primero agrega una clase de C++, en Tools, New C++ Class. Sin una, Unreal no puede empaquetarlo para la web.",
        "Abre Platforms y luego Package Project. En Package For, elige Wasm. En Build Configuration, elige Shipping.",
        "En el mismo menú, presiona Package Project y elige una carpeta vacía. Tu juego es la carpeta llamada Wasm que queda dentro.",
        "Haz un .zip de esa carpeta Wasm. No incluyas la que se llama Wasm-Debug.",
      ],
      note: "¿Tienes un juego más antiguo que Unreal 4 empaquetó para HTML5? Si se abre desde un index.html y ningún archivo pesa más de 50 MB, quizá también funcione.",
      action: studio,
    },
  },
  /** The guides for each engine share their ending, and each says what tends to go wrong with it. */
  engines: {
    title: "¿Hecho con un motor de juegos?",
    then: "Después ponlo en Ruken",
    ship: [
      "Haz un .zip con todo lo que hay en esa carpeta, con index.html en la carpeta principal.",
      "En Estudio, cuando pregunte dónde están los archivos de tu juego, elige En mi computadora. Luego elige el .zip. ¿Tu juego está en GitHub? Elige En GitHub, luego tu proyecto y la carpeta que tiene index.html dentro.",
      "En Primero pruébalo, presiona Jugarlo.",
    ],
    /** Unreal's files are too big for GitHub. */
    zip: [
      "En Estudio, cuando pregunte dónde están los archivos de tu juego, elige En mi computadora. Luego elige el .zip.",
      "En Primero pruébalo, presiona Jugarlo. Usa Chrome o Edge en una computadora.",
    ],
    zipSize:
      "En un juego de Unreal, Ruken acepta archivos de hasta 200 MB cada uno. El juego completo puede pesar hasta 500 MB, en 1500 archivos como máximo.",
    size: "Ruken acepta archivos de hasta 50 MB cada uno. El juego completo puede pesar hasta 500 MB, en 1500 archivos como máximo.",
    fixes: "Si no empieza",
    fix: {
      "web-game": [
        "Una pantalla negra suele significar que el juego no encuentra un archivo. Un nombre como /game.js debe ser game.js.",
        "Envía la carpeta que crea tu compilación, no la que tiene tu código fuente.",
      ],
      godot: [
        "Comprueba que Thread Support y Extensions Support estén desactivados y exporta otra vez. Ruken no puede ejecutar un juego que los necesite.",
        "En Project Settings, usa el renderizador Compatibility. Es el que funciona en la web.",
        "Los juegos escritos en C# aún no pueden crear una versión web en Godot 4.",
      ],
      unity: [
        "En Player Settings, desactiva native C/C++ multithreading y compila otra vez. Ruken no puede ejecutar un juego que lo necesite.",
        "Comprueba que la carpeta Build también esté, junto a index.html.",
      ],
      gamemaker: [
        "Revisa que index.html esté en la carpeta principal de tu .zip, no dentro de otra carpeta.",
        "No uses show_message. Su ventana no se abre en Ruken.",
      ],
      bevy: [
        "Comprueba que compilaste con --bundle. Pone juntos index.html y tu carpeta assets.",
        "¿Un archivo pesa más de 50 MB? Desactiva las funciones de Bevy que tu juego no usa y compila otra vez.",
      ],
      unreal: [
        "Solo Chrome y Edge pueden ejecutarlo, y se juega mejor en una computadora. En Safari y Firefox, Ruken dice a los jugadores qué navegador usar.",
        "¿Empieza en el nivel equivocado? En Project Settings, abre Maps & Modes y define Game Default Map.",
      ],
    },
    install: { label: "Instalar Bevy CLI", href: "https://thebevyflock.github.io/bevy_cli/cli/install.html" },
    epic: {
      label: "Leer la guía de Epic",
      href: "https://dev.epicgames.com/documentation/en-us/unreal-engine/packaging-your-project-for-webassembly",
    },
    command: "bevy build --release web --bundle",
  },
  feed: [
    {
      title: "Cómo funciona hoy",
      lines: [
        "Todos ven el mismo feed.",
        "Cada juego nuevo tiene un comienzo justo. Los juegos nuevos van cerca del principio para que se vean. Los buenos juegos suben porque la gente los juega.",
        "Solo cuenta el juego real. El juego está en tu pantalla y lo estás usando. Un juego olvidado en una pestaña oculta no suma nada.",
        "Un autor que juega su propio juego no suma nada. Tampoco el equipo de Ruken cuando lo juega.",
        "Los juegos que están empatados cambian de lugar de un día a otro.",
        "Cuando ya viste todos los juegos, el feed vuelve a empezar. Mientras Ruken tenga uno solo, termina después de ese.",
        "Los juegos hechos para adultos no están en el feed.",
        "Para autores. Puedes agregar más de un clip por juego. Si la gente mira tu clip pero no toca Jugar, te lo diremos. Números, en Estudio, muestra qué clip consigue que más personas jueguen.",
        "Lo que nos guardamos. No compartimos los números exactos para que nadie pueda hacer trampa con el feed.",
      ],
    },
    {
      title: "Lo que nunca hacemos",
      lines: [
        "Nadie puede pagar para que un juego suba en el feed. Pagar más no suma nada.",
        "Ruken no tiene anuncios.",
        "No vendemos tus datos.",
        "Todos los números que mostramos, como partidas y me gusta, vienen de personas reales.",
      ],
    },
  ],
  helper: "Deja que lo haga una IA",
  copy: "Copiar el mensaje",
  read: "Leer el mensaje",
  copied: "Copiado. Pégalo en tu asistente de IA.",
  manual: "Si no puedes copiarlo, abre Leer el mensaje, selecciona el texto y cópialo a mano.",
  intro:
    "¿Usas un asistente de IA para programar? Copia esto y pégalo ahí. Prepara tu juego para enviarlo. Después te dice qué te falta hacer en Ruken.",
  prompt: [
    "Ayúdame a poner mi juego en Ruken (ruken.io). Ruken es un sitio web donde la gente encuentra juegos web y los juega. Recibe un juego en un archivo .zip o desde GitHub, y lo ejecuta en un navegador web, en teléfonos y en computadoras.",
    "Prepara mi juego para enviarlo. No cambies cómo se juega. Pregúntame antes de eliminar algo o de publicarlo.",
    "Haz que el juego funcione en un navegador web, empezando desde un archivo llamado index.html. Si se hizo con un motor de juegos, expórtalo para la web (HTML5 o WebGL).",
    "Haz que funcione en un teléfono (táctil, con una pantalla más alta que ancha) y en una computadora (mouse y teclado, con una pantalla más ancha que alta). Debe ajustarse a la ventana en cualquier tamaño.",
    "Pon index.html en el primer nivel de la carpeta del juego. Usa rutas relativas como game.js. Usa solo archivos reales, sin enlaces ni Git LFS. Dime qué sitios web usa el juego, para scripts, fuentes o cualquier otra cosa.",
    "Haz un .zip del juego con index.html en la carpeta principal. Si el juego ya está en GitHub, mejor dime el nombre del repositorio, su rama y la carpeta que contiene index.html.",
    "Ayúdame a grabar clips de mi juego. " + clips.join(" ") + " " + maker.questions.pictures,
    "Cuando termines, dime cómo acabar en un navegador. Iniciar sesión en ruken.io, abrir Estudio en ruken.io/make, presionar Agregar un juego, responder las preguntas, probar el juego, leer el acuerdo de autor y presionar Enviar a revisión.",
  ].join("\n\n"),
  need: "Lo que necesitas",
  needs: [
    "Tu juego, funcionando en un navegador web. Empieza desde un archivo llamado index.html.",
    "Tu juego en un archivo .zip, o en GitHub.",
    "Un clip de alguien jugando tu juego. Los clips verticales son para teléfonos y los horizontales, para computadoras.",
    maker.questions.pictures,
    ...clips,
  ],
  steps: "Paso a paso",
  guide: [
    {
      title: "1. Únete a Ruken",
      lines: [
        "Únete a Ruken con tu correo. Te enviamos un código para comprobar que eres tú. ¿Ya tienes cuenta? Inicia sesión.",
      ],
    },
    {
      title: "2. Agrega tu juego",
      lines: [
        "Abre Estudio. Ponle un nombre a tu estudio y presiona Agregar un juego.",
        "Ponle a tu juego un nombre y una línea que lo describa. Luego agrega sus archivos. ¿Están en tu computadora? Elige un .zip con index.html en la carpeta principal. ¿Están en GitHub? Conéctalo, elige tu proyecto y dile a Ruken qué rama y qué carpeta tienen index.html.",
        "Agrega clips e imágenes, cuenta a los jugadores de qué trata tu juego y elige de qué tipo es. Di cómo se juega, qué sitios web usa y qué contiene. Ningún juego puede tener pornografía, apuestas ni anuncios.",
        "Elige cuándo se puede jugar. Para que lo prueben antes, abre Testers en tu juego y envía el enlace.",
      ],
    },
    {
      title: "3. Revísalo y envíalo",
      lines: [
        "En Primero pruébalo, presiona Jugarlo. Revisa tus respuestas. La primera vez, lee el acuerdo de autor y presiona Acepto. Presiona Enviar a revisión.",
      ],
    },
    {
      title: "4. Espera a que una persona lo vea",
      lines: [
        "Una persona revisa cada juego. La página de tu juego en Estudio dice cuándo tendrás respuesta. Si lo devolvemos, dice qué hay que arreglar. Arréglalo y envíalo otra vez.",
      ],
    },
    {
      title: "5. Los jugadores lo encuentran",
      lines: [
        "Cuando esté publicado, tu juego tendrá su propio enlace, como ruken.io/g/your-game. Presiona Verlo en Ruken para abrirlo.",
      ],
    },
  ],
  // Step 4 once Ruken's AI looks at a game first (src/features/pages/check.ts).
  aiFirst: {
    title: "4. Espera la respuesta",
    lines: [
      "Nuestra IA mira primero y rechaza solo los casos evidentes, como un juego que no empieza o que tiene anuncios. Una persona juega todo lo demás. La página de tu juego en Estudio dice cuándo tendrás respuesta. Si lo devolvemos, dice qué hay que arreglar. Arréglalo y envíalo otra vez.",
    ],
  },
  later: "Cámbialo después",
  change:
    "Abre tu juego en Estudio para cambiar cualquier cosa. Una persona revisa el cambio, y los jugadores siguen jugando la versión anterior mientras esperas. Puedes quitar tu juego de Ruken en cualquier momento.",
  fixes: "Si Ruken no puede iniciar tu juego",
  fix: [
    maker.gameFiles.noFolder,
    maker.gameFiles.noIndex,
    "Cambia los enlaces y los archivos guardados con Git LFS por los archivos mismos.",
  ],
  github: [
    "Crea una cuenta gratis en GitHub.",
    "Crea un repositorio nuevo. Así llama GitHub al lugar donde se guarda un juego. Ponle el nombre de tu juego.",
    "Sube los archivos de tu juego, todo lo que hay en la carpeta que tiene index.html dentro. GitHub acepta hasta 100 archivos a la vez. Si tienes más, súbelos en varias veces.",
    "Guárdalo. GitHub llama a esto “Commit changes”.",
    "Vuelve a Ruken y elige Conectar GitHub.",
  ],
  folder: "Prepara la carpeta de tu juego",
  setup: [
    "Ruken inicia tu juego desde un archivo llamado index.html.",
    "Primero abre index.html en tu propia computadora. Si tu juego funciona en tu navegador, está listo.",
    "Si hiciste tu juego con una herramienta para crear juegos, primero expórtalo para la web. La herramienta puede llamarlo “Web” o “HTML5”.",
    "Si index.html está dentro de otra carpeta, dile a Ruken cuál. En ¿Qué carpeta? escribe el nombre de la carpeta, como web/build.",
  ],
  recording: [
    {
      title: "En un teléfono o una tableta",
      devices: [
        {
          title: "iPhone o iPad",
          lines: [
            "Abre Ajustes (o Configuración) y luego Centro de control. Agrega Grabación de pantalla.",
            "Desliza hacia abajo desde la esquina superior derecha de la pantalla. En un teléfono con botón de inicio, desliza hacia arriba desde abajo.",
            "Presiona el botón redondo de grabar. Espera la cuenta de tres.",
            "Abre tu juego y juega.",
            "Desliza hacia abajo otra vez y presiona el botón de grabar para detener. Tu video está en Fotos.",
          ],
        },
        {
          title: "Teléfono Android",
          lines: [
            "Desliza hacia abajo desde la parte superior de la pantalla. Desliza otra vez si hace falta.",
            "Elige Grabar pantalla. Algunos teléfonos lo llaman Grabadora de pantalla.",
            "Presiona Iniciar.",
            "Abre tu juego y juega.",
            "Desliza hacia abajo y presiona Detener. Tu video está en Fotos o Galería.",
          ],
        },
      ],
    },
    {
      title: "En una computadora",
      devices: [
        {
          title: "Computadora con Windows",
          lines: [
            "Abre tu juego en tu navegador.",
            "Presiona a la vez la tecla Windows y la letra G. Se abre la Game Bar.",
            "Para el video vertical, primero haz la ventana del navegador más alta que ancha, como la pantalla de un teléfono. Para el video horizontal, hazla más ancha que alta.",
            "Elige Capturar y luego el botón redondo de grabar.",
            "Juega tu juego y luego elige el botón de detener. Tu video está en tu carpeta Videos, en Capturas.",
          ],
        },
        {
          title: "Mac",
          lines: [
            "Abre tu juego en tu navegador.",
            "Presiona a la vez Mayúsculas, Comando y 5.",
            "Para el video horizontal, elige Grabar toda la pantalla y luego Grabar.",
            "Para el video vertical, elige Grabar parte seleccionada. Arrastra el cuadro hasta que sea más alto que ancho, como la pantalla de un teléfono, y elige Grabar.",
            "Juega tu juego y luego presiona el botón de detener en la parte superior de la pantalla.",
            "Tu video está en tu Escritorio. Ruken acepta este tipo de archivo.",
          ],
        },
      ],
    },
    {
      title: "¿Pesa demasiado?",
      devices: [
        {
          title: "Un teléfono o una tableta",
          lines: [
            "Abre tu video en Fotos.",
            "Elige Editar.",
            "Arrastra hacia dentro los dos extremos de la tira de abajo, para que quede solo la parte que quieres.",
            "Elige OK o Listo. Queda guardado.",
          ],
        },
        {
          title: "QuickTime Player",
          lines: [
            "Abre tu video en QuickTime Player. Viene con todos los Mac.",
            "Elige Edición y luego Recortar.",
            "Arrastra hacia dentro los dos extremos amarillos y elige Recortar.",
            "Elige Archivo y luego Guardar.",
          ],
        },
      ],
    },
  ],
} satisfies HelpWordsShape;
