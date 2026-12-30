import { ADULT_AGE, MIN_AGE, MIN_AGE_QUEBEC } from "../../account-rules.ts";
import type { CompanyWordsShape } from "./shape.ts";

// About, News and the Press kit (docs/mockups/player/public.html). Each sentence is true today: section 7 of the public
// pages spec says what each waits for.
const plays = "Una persona juega cada juego antes de publicarlo.";
const floorFifty =
  "Floor Fifty: corredores que suben rebotando de plataforma en plataforma sobre una ciudad al anochecer";
/** YOUNGER_PLACES in account-rules.ts, which is in English. */
const youngerPlaces = "Estados Unidos y Canadá";

export const words = {
  /** Who looks at a game, said two ways as in ../makerpages/en.ts. check.ts picks. */
  looks: {
    person: "Una persona juega cada juego que entra. Ningún juego se publica sin eso.",
    ai: "Nuestra IA mira primero y rechaza solo lo evidente, como un juego que no arranca o que tiene anuncios. Una persona juega todo lo demás.",
  },
  see: "Ver los juegos",
  join: "Unirme gratis",
  choose: "Cómo elegimos",
  floorFifty,
  about: {
    title: "Quiénes somos - Ruken",
    description: "Ruken es un lugar para encontrar juegos rápidos y divertidos y jugarlos directo en tu navegador.",
    headline: "¿Qué es Ruken?",
    intro: `Ruken es un lugar para encontrar juegos rápidos y divertidos y jugarlos directo en tu navegador. ${plays}`,
    anyone: "No hace falta que seas gamer.",
    ages: `Ruken es para personas de ${MIN_AGE} años o más, o de ${MIN_AGE_QUEBEC} o más en Quebec. Fuera de ${youngerPlaces}, es para personas de ${ADULT_AGE} años o más.`,
    short:
      "Juegos cortos y buenos para el autobús, el sofá o tu descanso. Primero mira unos segundos. Juega los que te gusten. Cinco minutos o una hora, y paras cuando quieras.",
    /** The sentence from `looks` comes before `getsIn`. */
    picky: "Por qué somos exigentes",
    getsIn: "Solo se publican los buenos. Entrar significa algo.",
    who: "Quién hace los juegos",
    makers:
      "Los hacen sus autores. Sus juegos siguen siendo suyos. Desde el lanzamiento, cobran cuando la gente juega. Ruken también está haciendo ocho juegos propios. Cuando salgan, serán gratis para siempre y sin iniciar sesión, y no toman nada del fondo de los autores.",
    forMakers: "Para autores",
    never: "Lo que nunca hacemos",
    // Help says these four in the same words.
    nevers: [
      "Ruken no tiene anuncios.",
      "No vendemos tus datos.",
      "Nadie puede pagar para que un juego suba en el feed.",
      "Todos los números que mostramos, como partidas y me gusta, vienen de personas reales.",
    ],
    open: "Hecho a la vista de todos.",
    code: "La mayor parte del código de Ruken está en GitHub para que cualquiera lo lea. Las partes que eligen lo que sale en tu feed y frenan las trampas son privadas.",
    seeCode: "Ver el código en GitHub",
    github: "https://github.com/RukenApp/Ruken",
    close: "Compruébalo tú.",
  },
  news: {
    title: "Noticias - Ruken",
    headline: "Noticias",
    intro: "Las novedades de Ruken.",
    postTitle: (name: string) => `${name} - Ruken`,
    /** `main` is what each post's blue button says, and `more` its last link. posts.ts says where both go. */
    posts: {
      friends: {
        title: "Tu propia página y tus amigos",
        line: "Sigue a alguien que también te sigue y ya son amigos.",
        main: "Crear tu página",
        text: [
          "Ahora todo el mundo en Ruken tiene una página, con su nombre, una imagen y una línea para presentarse. Puedes retirar la tuya cuando quieras.",
          "Si tienes menos de 18 años, tu página es solo para amigos. Los demás ven solo tu nombre, tu dirección, tus números y Seguir. Nadie más, ni siquiera un amigo, ve tu imagen.",
          "Sigue a alguien que también te sigue y ya son amigos. Los amigos pueden enviarse juegos. También pueden ver a qué juegas, y eso lo puedes desactivar en Ajustes.",
          "Puedes silenciar, restringir o bloquear a cualquiera. Nunca se lo decimos.",
        ],
      },
      open: {
        title: "Ruken ya está abierto",
        line: "Juegos rápidos y divertidos en tu navegador, y una persona juega cada uno antes de publicarlo.",
        main: "Ver los juegos",
        more: "Cómo elegimos",
        text: [
          "Ruken ya está abierto en ruken.io. Es un lugar para encontrar juegos rápidos y divertidos y jugarlos directo en tu navegador, en tu teléfono, tableta o computadora.",
          `${plays} No hay anuncios ni nada que descargar.`,
          "El primer juego es Floor Fifty. Rebota más alto y haz carreras con otros.",
          "Unirse es gratis hasta el lanzamiento, y no pedimos tarjeta. Desde el lanzamiento cuesta US$9.99 al mes. No se te cobrará nada a menos que agregues una forma de pago.",
        ],
      },
      studio: {
        title: "Envía tu juego desde Estudio",
        line: "Agrega tu juego paso a paso, pruébalo y envíalo a revisión.",
        main: "Envía tu juego",
        more: "Leer la guía para autores",
        text: [
          "Los autores ya pueden enviar un juego desde Estudio. Pregunta una cosa a la vez: el nombre de tu juego, sus archivos en GitHub, clips que muestren cómo se juega y qué contiene.",
          "Primero puedes probar tu juego y luego presionar Enviar a revisión. Nada se publica hasta que una persona lo haya jugado. Si hay algo que arreglar, la nota dice qué.",
        ],
      },
    },
  },
  press: {
    title: "Kit de prensa - Ruken",
    headline: "Kit de prensa",
    intro: "Nuestro nombre, colores y pantallas, listos para usar.",
    short: "Ruken en un párrafo",
    copy: "Copiar esto",
    paragraph: `Ruken es un sitio web de juegos rápidos y divertidos. Encuentras un juego y lo juegas directo en tu navegador, en un teléfono, tableta o computadora. ${plays} No hay anuncios. Ruken es gratis hasta el lanzamiento y después cuesta US$9.99 al mes. A partir de entonces, la mitad de cada membresía va a las personas que hacen los juegos, después de impuestos y comisiones de pago. Ruken también está haciendo ocho juegos propios. Cuando salgan, serán gratis para siempre y sin iniciar sesión.`,
    know: "Datos útiles",
    facts: {
      name: { label: "Nombre", text: "Ruken" },
      where: { label: "Dónde", text: "ruken.io" },
      since: "Abierto desde",
      first: { label: "Primer juego", text: "Floor Fifty" },
      getsIn: "Cómo entran los juegos",
      price: { label: "Precio", text: "Gratis hasta el lanzamiento; después, US$9.99 al mes" },
    },
    logo: "Logotipo",
    logos: {
      white: { get: "Logotipo blanco", alt: "Ruken en blanco" },
      green: { get: "Logotipo verde", alt: "Ruken en verde" },
      icon: { get: "Icono", alt: "El icono de Ruken" },
    },
    colours: "Colores",
    /** By their names in src/lib/ui/tokens.css, which has their codes. */
    named: {
      felt: "Verde pizarra profundo",
      "felt-raised": "Verde crepúsculo",
      pay: "Azul",
      "pay-light": "Azul rey pálido",
      sage: "Verde glauco",
      chalk: "Blanco",
    },
    screens: "Pantallas",
    taken: "Capturas de ruken.io del 22 de diciembre de 2026",
    computer: { line: "El feed, en una computadora", alt: "El feed en una computadora, con Floor Fifty en pantalla" },
    phone: { line: "El feed, en un teléfono", alt: "El feed en un teléfono, con Floor Fifty en pantalla" },
  },
} satisfies CompanyWordsShape;
