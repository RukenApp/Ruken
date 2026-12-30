import type { AppWords } from "./shape.ts";

export const words = {
  locale: "fr",
  openNetwork: "Ouvrir les réglages Wi\u2011Fi",
  // The computer app only (site.html#newver, #oldver).
  newer: {
    title: "Une nouvelle version est prête",
    line: "Télécharge-la sur ruken.io, puis ouvre-la.",
    later: "Pas maintenant",
  },
  tooOld: {
    title: "Cette version est trop ancienne",
    line: "Télécharge la nouvelle sur ruken.io, puis ouvre-la. Tes jeux et ton compte restent les mêmes.",
  },
  openSite: "Ouvrir ruken.io",
} as const satisfies AppWords;
