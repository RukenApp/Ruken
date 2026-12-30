import type { AppWords } from "./shape.ts";

export const words = {
  locale: "es",
  openNetwork: "Abrir ajustes de Wi\u2011Fi",
  // The computer app only (site.html#newver, #oldver).
  newer: { title: "Hay una versión nueva", line: "Descárgala de ruken.io y ábrela.", later: "Ahora no" },
  tooOld: {
    title: "Esta versión es demasiado antigua",
    line: "Descarga la nueva de ruken.io y ábrela. Tus juegos y tu cuenta siguen igual.",
  },
  openSite: "Abrir ruken.io",
} as const satisfies AppWords;
