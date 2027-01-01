import type { RulesWords } from "./shape.ts";

export const words = {
  locale: "es",
  title: "Reglas de la casa",
  description: "Qué está bien en Ruken, qué no y qué pasa entonces.",
  held: "Leer las reglas de la casa",
  how: "Cómo denunciar algo",
  short: [
    "Trata bien a la gente y cuida a los niños.",
    "Comparte solo lo tuyo y no te hagas pasar por nadie.",
    "Si rompes una regla, podemos quitar lo que publicaste, pausar tu cuenta o cerrarla.",
  ],
  parts: {
    kind: {
      title: "Trata bien a la gente",
      text: "Habla del juego, no de la persona. Nada de insultos, odio ni amenazas. No acoses a nadie ni le digas que se haga daño.",
    },
    kids: {
      title: "Cuida a los niños",
      text: "Nunca nada que pueda dañar a un menor. Cerramos la cuenta y lo denunciamos como pide la ley.",
    },
    sexual: {
      title: "Nada sexual",
      text: "Nada de desnudos ni contenido sexual en nombres, páginas, imágenes, clips o reseñas. Un juego para adultos lo dice en su página y comprueba la edad primero.",
    },
    secret: {
      title: "Lo privado es privado",
      text: "No compartas la dirección, el teléfono, los mensajes ni las imágenes privadas de nadie. Tampoco imágenes inventadas de personas reales.",
    },
    yours: {
      title: "Comparte lo tuyo",
      text: "Sube solo juegos, imágenes y textos que hiciste tú o que tienes derecho a usar.",
    },
    real: { title: "No te hagas pasar por nadie", text: "No finjas ser otra persona, otro autor o Ruken." },
    scams: {
      title: "Sin estafas ni spam",
      text: "Nada de engaños, enlaces peligrosos ni pedir contraseñas. No publiques lo mismo una y otra vez.",
    },
    fair: {
      title: "Juega limpio",
      text: "Nada de partidas ni reseñas falsas, y no des nada a cambio de una buena reseña. No entres a la fuerza en Ruken ni en la cuenta de nadie.",
    },
    honest: {
      title: "Denuncia con honestidad",
      text: "Denuncia lo que rompe estas reglas, no lo que simplemente no te gusta.",
    },
    after: {
      title: "Qué pasa si rompes una",
      text: "Podemos quitar lo que publicaste. La primera vez recibes una advertencia. La segunda, tu cuenta queda en pausa 7 días, y la tercera, 30. Después se puede cerrar para siempre. Cada una deja de contar después de un año. Por amenazas, fraude o daño a un menor, podemos cerrar una cuenta de inmediato.",
    },
    again: {
      title: "Si nos equivocamos",
      text: "Te decimos en tu bandeja qué decidimos. Ahí toca Pídenos otra revisión, una vez por cada decisión.",
    },
    seen: {
      title: "Si ves algo",
      text: "Denuncia el juego o la página. Nunca le decimos a nadie quién hizo una denuncia.",
    },
  },
} satisfies RulesWords;
