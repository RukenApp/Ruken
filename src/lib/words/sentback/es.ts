import type { SentBackWords } from "./shape.ts";

// What a maker reads about something that was sent back, by the first part or kind each reason is for and its code. What
// staff choose from is in src/features/checks/library/, in the same order. `name` is the game's.
export const words = {
  game: {
    name: {
      rude: "No podemos mostrar este nombre en Ruken. Es ofensivo. Elige otro.",
      not_this_game: "Este nombre es de otro juego. Elige uno propio.",
    },
    one_line: {
      rude: "No podemos mostrar esta línea en Ruken. Es ofensiva. Escribe otra.",
      not_this_game: (name: string) => `Esta línea no habla de tu juego. Di qué es ${name}.`,
    },
    files: {
      wont_start: "Tu juego no arrancó cuando lo probamos. Arréglalo en GitHub y envíalo otra vez.",
      breaks: "Tu juego dejó de funcionar mientras jugábamos. Arréglalo en GitHub y envíalo otra vez.",
      past_limit: "Tu juego tiene demasiado contenido para Ruken. Quita algunos archivos en GitHub y envíalo otra vez.",
      pornography: "Ruken no acepta pornografía.",
      gambling: "Las apuestas no están permitidas en Ruken.",
      ads: "Los juegos de Ruken no pueden tener anuncios. Quítalos en GitHub y envíalo otra vez.",
      not_good_enough: (name: string) =>
        `${name} funciona, pero aún no tiene la calidad que pide Ruken. Cambia primero esto:`,
      someone_elses: (name: string) =>
        `${name} usa el trabajo de otra persona. Quítalo o consigue permiso, y luego envíalo de nuevo. Esto es lo que vimos:`,
    },
    plays_on: {
      needs_keyboard: (name: string) =>
        `${name} necesita un teclado. Agrega controles táctiles o quita la pantalla táctil de cómo se juega.`,
    },
    upright_video: {
      sideways: "Está de lado. Gíralo para que se vea derecho.",
      not_this_game: (name: string) => `Muestra otro juego. Agrega un video de ${name}.`,
      too_dark: "Está demasiado oscuro para verse. Grábalo otra vez con más luz.",
    },
    age_rating: {
      wrong_age: (name: string) => `Creemos que ${name} es para jugadores mayores. Elige otra vez.`,
    },
    other_websites: {
      not_listed: "Tu juego usa un sitio web que no está en tu lista. Agrégalo.",
    },
    about: {
      rude: "No podemos mostrar esto en Ruken. Es ofensivo. Escríbelo de otra manera.",
      not_this_game: (name: string) => `Lo que escribiste no habla de tu juego. Di qué es ${name}.`,
      ads: (name: string) => `Quita los enlaces y los anuncios de lo que escribiste sobre ${name}.`,
    },
    kind: {
      wrong_kind: (name: string) => `${name} no nos parece ese tipo de juego. Elige el que mejor le quede.`,
      wrong_tags: (name: string) => `Algo de lo que elegiste no encaja con ${name}. Elige solo lo que sí encaje.`,
    },
    facts: {
      languages: (name: string) =>
        `No encontramos en ${name} todos los idiomas que elegiste. Elige solo los que tiene.`,
      players: (name: string) => `${name} no se juega como dijiste. Elige cómo se juega de verdad.`,
      flashing_lights: (name: string) => `${name} tiene luces intermitentes. Indícalo para que los jugadores lo sepan.`,
      wrong_facts: (name: string) => `Algo de lo que elegiste no es cierto en ${name}. Elige solo lo que sí lo es.`,
    },
    pictures: {
      not_this_game: (name: string) =>
        `Tus imágenes deben mostrar cómo se juega ${name}. Agrega imágenes del propio juego.`,
      not_allowed: "Algo en tus imágenes no está permitido en Ruken. Quítalo y agrega otra.",
    },
    release: {
      wrong_day: (name: string) => `Elige el día en que sale ${name}.`,
    },
    updates: {
      not_this_game: (name: string) => `Escribe sobre las novedades de ${name}.`,
    },
    page_look: {
      not_allowed: "No podemos mostrar esta portada en Ruken. Elige otra.",
    },
  },
  listing: {
    extra: {
      rude: "No podemos mostrar esto en Ruken. Es ofensivo. Cámbialo.",
      not_this_game: (name: string) => `Esto no tiene que ver con ${name}. Di qué es en tu juego.`,
      stays_locked: "Lo probamos y siguió bloqueado. Arregla tu juego y envíalo otra vez.",
      never_locked: "Los jugadores pueden usarlo sin comprarlo. Bloquéalo en tu juego y envíalo otra vez.",
      not_as_said: "Lo que reciben los jugadores no es lo que escribiste. Cambia el texto o tu juego.",
      wrong_picture: "La imagen no muestra lo que reciben los jugadores. Elige otra.",
    },
    achievement: {
      never_comes: "Lo hicimos y tu juego no nos avisó. Revisa el código en tu juego y envíalo otra vez.",
      cant_be_earned: "No pudimos conseguir este. Asegúrate de que los jugadores puedan y envíalo otra vez.",
      not_how: "Tu texto no dice cómo conseguirlo. Di qué tiene que hacer el jugador.",
    },
    language: {
      says_other: "Una parte no dice lo mismo que tu versión en inglés. Lee cada línea otra vez y corrígela.",
      hard_to_read:
        "Hay una parte que cuesta leer. Pide a alguien que hable el idioma que la lea contigo y envíala otra vez.",
      other_language: "Una parte está en otro idioma. Escribe todas las líneas en el que agregaste.",
    },
    edition: {
      wont_play: "No pudimos jugar esta versión. Arregla sus archivos y envíala otra vez.",
      other_game: (name: string) =>
        `Esto no es ${name}. Una versión es el mismo juego hecho de otra manera. Si es otro juego, agrégalo aparte.`,
      wrong_age: "Esta versión contiene cosas que no nos dijiste. Responde otra vez qué contiene.",
    },
  },
} satisfies SentBackWords;
