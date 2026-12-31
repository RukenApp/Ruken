import type { LockedWords } from "./shape.ts";

export const words = {
  locale: "pt-BR",
  title: "Por enquanto, o Ruken é para maiores de 18",
  kept: "Sua conta está bloqueada, não excluída. Tudo o que está nela continua lá.",
  /** `day` is their 18th birthday. */
  opens: (day: string) => `Ela abre de novo sozinha em ${day}, quando você fizer 18 anos.`,
  download: "Baixar meus dados",
} satisfies LockedWords;
