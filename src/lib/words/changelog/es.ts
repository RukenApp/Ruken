import type { ChangelogWordsShape } from "./shape.ts";

export const words = {
  title: "Registro de cambios",
  intro: "Las novedades de Ruken, de la más nueva a la más antigua.",
  newsletter: "El boletín de Ruken en Substack",
  kinds: { new: "Nuevo", changed: "Cambio", fixed: "Arreglado" },
  ways: { contact: "Escríbenos", studio: "Leer la guía para autores", rules: "Leer las reglas de la casa" },
  changes: {
    wishlist: {
      title: "Guarda un juego en tu lista de deseos antes de que salga",
      line: "Toca Lista de deseos en un juego que aún no ha salido, y te avisaremos cuando salga.",
    },
    early: {
      title: "Juega antes que los demás",
      line: "Algunos autores dejan probar su juego antes de que salga. Pídelo en la página del juego y te avisaremos si te eligen.",
    },
    release: {
      title: "Elige el día en que sale tu juego",
      line: "Los autores pueden elegir una fecha de salida. Cuando hayamos aprobado el juego, saldrá solo ese día.",
    },
    useas: {
      title: "Usa Ruken como tu estudio",
      line: "Sigue, da me gusta y guarda como tu estudio, y lee su bandeja. Pueden hacerlo sus Titulares y quienes pueden editar.",
    },
    gamepads: {
      title: "Entérate de si un juego necesita un control",
      line: "La página del juego lo dice antes de que presiones Jugar. El juego empieza solo cuando conectas el tuyo.",
    },
    loading: {
      title: "Los juegos grandes tienen tiempo para cargar",
      line: "Si un juego grande todavía está cargando, ahora te lo decimos, y Ruken lo espera.",
    },
    typing: {
      title: "La búsqueda perdona los errores al escribir",
      line: "Aunque te equivoques en una o dos letras, la búsqueda encuentra el juego.",
    },
    search: {
      title: "Juegos en la búsqueda antes de escribir",
      line: "Sigue con un juego que ya jugaste, mira los nuevos o elige un tipo de juego.",
    },
    followed: {
      title: "Un correo cuando un autor que sigues tiene un juego nuevo",
      line: "Puedes desactivar estos correos en Ajustes.",
    },
    preview: {
      title: "Mira tu página antes de guardarla",
      line: "Muestra tus colores mientras los eliges y, si eres autor, también tu banner.",
    },
    taps: {
      title: "Toca un clip dos veces para darle me gusta",
      line: "En un teléfono o una tableta, bastan dos toques rápidos.",
    },
    signins: {
      title: "Un correo si alguien entra desde un lugar nuevo",
      line: "Si alguien entra en tu cuenta desde otro tipo de dispositivo o desde otro país, te enviamos un correo. Desde ahí puedes elegir una contraseña nueva.",
    },
    rules: { title: "Las reglas de la casa", line: "Lee qué se permite en Ruken y qué pasa si rompes una regla." },
    terms: { title: "Nuevos Términos y nueva Privacidad", line: "Puedes leer ambas páginas en los ocho idiomas." },
    contact: {
      title: "Nueva página de contacto",
      line: "Haz una pregunta o cuéntanos un problema. No necesitas una cuenta.",
    },
    adults: {
      title: "Por ahora, Ruken es para mayores de 18",
      line: "Debes tener 18 años o más para crear una cuenta. Si tienes menos y ya tienes una, queda bloqueada hasta que cumplas 18. No se borra nada de lo que hay en ella.",
    },
    command: {
      title: "Usa Ruken desde una terminal",
      line: "Busca, guarda juegos y ocúpate de los tuyos escribiendo. Empieza con npx @ruken/cli.",
    },
    iphone: {
      title: "Los clips siguen en pantalla en el iPhone",
      line: "El feed ya no se pone negro cuando sales de él. Cuando vuelves, el clip sigue donde estaba.",
    },
    japan: { title: "Ya puedes registrarte en Japón", line: "Necesitas un correo y tener 18 años o más." },
    beta: {
      title: "La beta privada está abierta",
      line: "Únete con una invitación, o entra en la lista de espera y te avisaremos por correo cuando te toque. Cualquiera puede mirar.",
    },
    animations: {
      title: "Las páginas se mueven y los botones responden",
      line: "Pequeñas animaciones muestran adónde vas. Puedes desactivarlas en Ajustes.",
    },
    languages: {
      title: "Ruken habla ocho idiomas",
      line: "Lee Ruken en inglés, español, portugués de Brasil, japonés, coreano, chino simplificado, francés o ruso.",
    },
    editions: {
      title: "Juegos con más de una versión",
      line: "Los autores pueden ofrecer más de una versión de un juego. Eliges una al presionar Jugar.",
    },
    teams: {
      title: "Haz juegos en equipo",
      line: "Crea un estudio, invita a otras personas y elige qué puede hacer cada una.",
    },
    zip: {
      title: "Envía tu juego como .zip",
      line: "Los archivos de un juego pueden venir de tu computadora, además de GitHub. También puedes volver a una versión anterior.",
    },
    trylink: {
      title: "Prueba tu juego con un enlace",
      line: "Consigue un enlace que abre tu juego en cualquier teléfono o computadora antes de enviarlo. Funciona durante 7 días.",
    },
    numbers: {
      title: "Más números para los autores",
      line: "Mira qué trae jugadores a tu juego y cómo le va a cada clip.",
    },
    oceania: {
      title: "Ya puedes registrarte en Australia y Nueva Zelanda",
      line: "Necesitas un correo y tener 18 años o más.",
    },
    email: { title: "Únete con un correo", line: "Ya no necesitas un número de teléfono para unirte a Ruken." },
    faster: {
      title: "Páginas más rápidas",
      line: "Ruken ahora funciona cerca de su base de datos, así que las páginas se abren antes.",
    },
    page: {
      title: "Tu propia página",
      line: "Todo el mundo en Ruken tiene una página con su nombre y una línea para presentarse. Puedes retirar la tuya cuando quieras.",
    },
    open: {
      title: "Ruken ya está abierto",
      line: "Juegos rápidos y divertidos en tu navegador, y una persona juega cada uno antes de publicarlo. El primero es Floor Fifty.",
    },
    studio: {
      title: "Envía tu juego desde Estudio",
      line: "Agrega tu juego paso a paso, pruébalo y envíalo a revisión.",
    },
  },
} satisfies ChangelogWordsShape;
