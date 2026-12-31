import { ADULT_AGE } from "../../account-rules.ts";
import type { CompanyWordsShape } from "./shape.ts";

// About, News and the Press kit (docs/mockups/player/public.html). Each sentence is true today: section 7 of the public
// pages spec says what each waits for.
const plays = "Una persona juega cada juego antes de publicarlo.";
const ages = `Ruken es para personas de ${ADULT_AGE} años o más.`;
const floorFifty =
  "Floor Fifty: corredores que suben rebotando de plataforma en plataforma sobre una ciudad al anochecer";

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
    ages,
    short:
      "Juegos cortos y buenos para el autobús, el sofá o tu descanso. Primero mira unos segundos. Juega los que te gusten. Cinco minutos o una hora, y paras cuando quieras.",
    /** The sentence from `looks` comes before `getsIn`. */
    picky: "Por qué somos exigentes",
    getsIn: "Solo se publican los buenos. Entrar significa algo.",
    who: "Quién hace los juegos",
    makers:
      "Los hacen sus autores. Sus juegos siguen siendo suyos. Ruken también está haciendo ocho juegos propios. Cuando salgan, serán gratis para siempre y sin iniciar sesión.",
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
          "Sigue a alguien que también te sigue y ya son amigos. Los amigos pueden enviarse juegos. También pueden ver a qué juegas, y eso lo puedes desactivar en Ajustes.",
          "Puedes silenciar o bloquear a cualquiera. Nunca se lo decimos.",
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
          "Unirse es gratis hasta el lanzamiento, y no pedimos tarjeta.",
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
    paragraph: `Ruken es un sitio web de juegos rápidos y divertidos. Encuentras un juego y lo juegas directo en tu navegador, en un teléfono, tableta o computadora. ${plays} ${ages} No hay anuncios. Ruken es gratis hasta el lanzamiento. Ruken también está haciendo ocho juegos propios. Cuando salgan, serán gratis para siempre y sin iniciar sesión.`,
    know: "Datos útiles",
    facts: {
      name: { label: "Nombre", text: "Ruken" },
      where: { label: "Dónde", text: "ruken.io" },
      since: "Abierto desde",
      first: { label: "Primer juego", text: "Floor Fifty" },
      age: { label: "Edad", text: `${ADULT_AGE} años o más` },
      getsIn: "Cómo entran los juegos",
      price: { label: "Precio", text: "Gratis hasta el lanzamiento" },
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
    taken: (day: string) => `Capturas de ruken.io del ${day}`,
    shots: {
      "home-computer": {
        line: "La portada, en una computadora",
        alt: "La portada en una computadora, con Floor Fifty como nuestra elección",
      },
      "feed-computer": {
        line: "El feed, en una computadora",
        alt: "El feed en una computadora, con Floor Fifty en pantalla",
      },
      "game-computer": {
        line: "La página de un juego, en una computadora",
        alt: "La página de Floor Fifty en una computadora",
      },
      "maker-computer": {
        line: "La página de un autor, en una computadora",
        alt: "La página del autor de Floor Fifty en una computadora",
      },
      "home-phone": {
        line: "La portada, en un teléfono",
        alt: "La portada en un teléfono, con Floor Fifty como nuestra elección",
      },
      "feed-phone": { line: "El feed, en un teléfono", alt: "El feed en un teléfono, con Floor Fifty en pantalla" },
      "game-phone": { line: "La página de un juego, en un teléfono", alt: "La página de Floor Fifty en un teléfono" },
      "maker-phone": {
        line: "La página de un autor, en un teléfono",
        alt: "La página del autor de Floor Fifty en un teléfono",
      },
    },
  },
  licenses: {
    title: "Licencias - Ruken",
    description: "El código, las letras y los iconos de otras personas con los que está hecho Ruken, y sus licencias.",
    headline: "Hecho con el trabajo de otras personas",
    intro:
      "Ruken está hecho con código, tipos de letra e iconos que otras personas comparten. Gracias a todas. Aquí están sus nombres y sus licencias.",
    site: {
      title: "En la web",
      text: "Lo que descarga tu navegador cuando abres Ruken.",
      way: "Leer la lista de la web",
    },
    computer: {
      title: "En la app de ordenador",
      text: "Lo que lleva dentro Ruken para Windows, Mac y Linux.",
      way: "Leer la lista de la app de ordenador",
    },
    phone: {
      title: "En la app de Android",
      text: "Lo que lleva dentro Ruken para teléfonos Android.",
      way: "Leer la lista de la app de Android",
    },
    code: {
      title: "El código de Ruken",
      text: "Casi todo está en GitHub y cualquiera puede leerlo. La licencia que hay allí dice qué puedes hacer con él.",
      way: "Ver el código en GitHub",
    },
    names: {
      title: "Nombres y logotipos",
      text: "Los nombres y logotipos de otras empresas que ves en Ruken son suyos. Que aparezcan aquí no significa que trabajen con nosotros.",
    },
  },
} satisfies CompanyWordsShape;
