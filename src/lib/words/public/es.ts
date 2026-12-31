import type { PublicWordsShape } from "./shape.ts";

// The frame round every public page, and Home (docs/mockups/player/public.html).
export const words = {
  skip: "Ir al contenido",
  menu: {
    name: "Principal",
    open: "Menú",
    close: "Cerrar el menú",
    explore: "Explorar",
    home: "Inicio",
    choose: "Cómo elegimos",
    makers: "Para autores",
    more: "Más",
    help: "Ayuda",
    makerHelp: "Ayuda para autores",
    ruken: "Ruken",
    about: "Quiénes somos",
    news: "Noticias",
    press: "Kit de prensa",
    apps: "Descarga las apps",
    smallPrint: "La letra pequeña",
    rules: "Reglas de la casa",
    terms: "Términos",
    privacy: "Privacidad",
    cookies: "Cookies",
    agreement: "Acuerdo de autor",
  },
  join: {
    title: "Crea una cuenta gratis",
    line: "Guarda juegos para después y sigue a los autores que te gustan.",
    button: "Unirme gratis",
    signIn: "Iniciar sesión",
  },
  back: "Volver al feed",
  closing: "Ruken, 2026. Los SMS solo los envía Ruken. Nunca te pedimos tu código.",

  // Home. Every line here is held to the spec's list of what is true today (2026-12-22-public-pages-design.md, part 7).
  home: {
    title: "Ruken - La consola de todos los días",
    description: "Juegos rápidos y divertidos en tu navegador, y una persona juega cada uno antes de publicarlo.",
    headline: "Juegos rápidos y divertidos.",
    anywhere: "Juega donde sea.",
    played: "Una persona juega cada juego antes de publicarlo.",
    none: "Sin juegos basura. Sin anuncios. Nada que descargar.",
    choose: "Cómo elegimos",
    watch: "Ver el feed",
    today: "Elegido para hoy",
    pick: "Nuestra elección",
    by: (maker: string) => `de ${maker}`,
    playsWith: (what: string) => `Se juega con: ${what}`,
    play: "Jugar",
    terms: "Inicia sesión para jugar. Gratis hasta el lanzamiento; después, US$9.99 al mes.",
    clip: (game: string) => `Un clip que muestra cómo se juega ${game}`,
    playClip: "Reproducir el clip",
    whyTitle: "Por qué lo elegimos",
    whyBy: "Una persona de Ruken",
    // One text for each game's short name, in the owner's own words. With none, Home leaves the note out.
    why: {} as Readonly<Record<string, string>>,
    good: "Preferimos mostrarte un juego bueno que cien malos.",
    // Which of the two shows is `aiLooksFirst` in src/features/pages/check.ts.
    check: {
      person: "Una persona juega cada juego que entra. Ningún juego se publica sin eso.",
      ai: "Nuestra IA mira primero y rechaza solo lo evidente, como un juego que no arranca o que tiene anuncios. Una persona juega todo lo demás.",
    },
    send: "Envía tu juego",
    soon: {
      title: "Próximamente de Ruken",
      mark: "Próximamente",
      line: "Estamos haciendo ocho juegos propios. Cuando salgan, serán gratis para siempre y sin iniciar sesión.",
    },
    own: {
      "dust-bunny": "Una aspiradora diminuta, 30 segundos y una casa llena de polvo.",
      "night-market": "Combina bocadillos y atiende la fila antes de que se vaya.",
      "who-lives-where": "Lee las pistas y pon a cada quien en su casa. Uno al día.",
      "rooftop-golf": "Minigolf por las azoteas de la ciudad. Un hoyo nuevo cada día.",
      "one-more-lap": "Mantén presionado para derrapar, suelta para enderezar y supera tu mejor vuelta.",
      "still-water": "Lanza, espera a que piquen y llena un libro de peces raros.",
      lamplighter: "Solo sigue moviéndote. Tu farol combate la oscuridad.",
      "soup-of-the-day": "Echa cartas a la olla y conquista a comensales exigentes.",
    },
    cost: {
      title: "Cuánto cuesta",
      parts: [
        { when: "Hasta el lanzamiento", price: "Gratis", line: "Todos los juegos, con una cuenta gratis." },
        {
          when: "Desde el lanzamiento",
          price: "US$9.99 al mes",
          line: "Abre todos los juegos de otros autores. No se te cobrará nada a menos que agregues una forma de pago.",
        },
        {
          when: "Siempre",
          price: "Gratis, sin iniciar sesión",
          line: "Los juegos que hace Ruken, cuando salgan. Sin cuenta y sin membresía, nunca.",
        },
      ],
    },
    apps: { title: "Descarga las apps", line: "Ruken funciona en tu navegador. También hay una app, si la prefieres." },
    promises: {
      label: "Lo que prometemos",
      list: [
        { title: "Sin juegos basura", line: "Una persona juega cada juego antes de publicarlo." },
        { title: "Sin anuncios", line: "Ni antes de un juego ni durante." },
        { title: "Nada que descargar", line: "Juega en tu teléfono, tableta o computadora." },
        { title: "¿Tienes un control?", line: "Todos los juegos funcionan con uno." },
      ],
    },
  },
} satisfies PublicWordsShape;
