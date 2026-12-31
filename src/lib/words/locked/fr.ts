import type { LockedWords } from "./shape.ts";

export const words = {
  locale: "fr",
  title: "Pour l'instant, Ruken est réservé aux 18 ans et plus",
  kept: "Ton compte est verrouillé, pas supprimé. Tout ce qu'il contient reste là.",
  /** `day` is their 18th birthday. */
  opens: (day: string) => `Il rouvrira tout seul le ${day}, quand tu auras 18 ans.`,
  download: "Télécharger mes infos",
} satisfies LockedWords;
