import type { AskToPlayWords } from "./shape.ts";

export const words = {
  ask: "Demander à tester",
  asked: "Tu as demandé à tester",
  tell: "On te préviendra si l'auteur te choisit.",
  stop: "Annuler ma demande",
  question: "Ne plus demander à tester ?",
  keep: "Garder ma demande",
  again: (maker: string) => `${maker} ne la verra plus. Tu pourras redemander plus tard.`,
  picked: "Tu participes au test",
  free: "Gratuit jusqu'à l'ouverture de Ruken.",
  early: (maker: string) => `${maker} te fait jouer avant tout le monde.`,
  leave: "Quitter le test",
  leaving: "Quitter le test ?",
  stay: "Rester",
  later: (name: string) => `Tu pourras quand même jouer à ${name} à sa sortie.`,
  declined: "Pas cette fois",
  other: (maker: string) => `${maker} a choisi d'autres testeurs. Tu pourras jouer à la sortie.`,
  soon: (day: string) => `Sort le ${day}`,
} satisfies AskToPlayWords;
