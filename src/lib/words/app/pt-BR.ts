import type { AppWords } from "./shape.ts";

export const words = {
  locale: "pt-BR",
  openNetwork: "Abrir ajustes de Wi\u2011Fi",
  // The computer app only (site.html#newver, #oldver).
  newer: { title: "Tem uma versão nova", line: "Baixe em ruken.io e depois abra.", later: "Agora não" },
  tooOld: {
    title: "Esta versão é antiga demais",
    line: "Baixe a nova em ruken.io e depois abra. Seus jogos e sua conta continuam iguais.",
  },
  openSite: "Abrir ruken.io",
} as const satisfies AppWords;
