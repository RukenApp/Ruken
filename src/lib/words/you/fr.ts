import { countsIn } from "../counts.ts";
import type { YouWords } from "./shape.ts";

const counts = countsIn("fr");

export const words = {
  title: "Toi",
  private: "Tu es la seule personne à voir ça.",
  keep: "Continuer à jouer",
  wishlistNews: "On te préviendra dans ta boîte de réception le jour où chacun sort.",
  library: "Bibliothèque de jeux",
  tabName: "Bibliothèque",
  owned: "Ce que tu as acheté",
  mine: "Mes jeux",
  find: "Trouver des jeux",
  games: (n: number) => (!n ? "Encore aucun" : counts(n, { one: "# jeu", other: "# jeux" })),
  tabs: { played: "Joués", wishlist: "Liste de souhaits", playtests: "Tests" },
  lists: { saved: "Enregistrés", liked: "Aimés", reposts: "Reposts", sent: "Envoyés" },
  empty: {
    played: ["Tu n'as encore joué à rien", "Les jeux auxquels tu joues s'affichent ici."],
    wishlist: [
      "Rien dans ta liste de souhaits",
      "Appuie sur « Liste de souhaits » sur un jeu qui n'est pas encore sorti.",
    ],
    playtests: ["Pas encore de tests", "Quand un auteur t'invite à tester un jeu, il s'affiche ici."],
    owned: ["Aucun achat pour le moment", "Les extras que tu achètes dans un jeu s'affichent ici."],
    saved: ["Rien d'enregistré pour le moment", "Les jeux que tu enregistres s'affichent ici."],
    liked: ["Aucun j'aime pour le moment", "Les jeux que tu aimes s'affichent ici."],
    reposts: ["Pas encore de reposts", "Tes reposts s'affichent ici."],
    sent: ["Rien d'envoyé pour le moment", "Les jeux que tu envoies à tes amis s'affichent ici."],
  } as const,
  friends: (n: number) => `Envoyé à ${counts(n, { one: "# ami", other: "# amis" })}`,
  gone: "Plus sur Ruken · Tes sauvegardes sont conservées",
  today: "Aujourd'hui",
  yesterday: "Hier",
  daysAgo: (days: number) => `Il y a ${counts(days, { one: "# jour", other: "# jours" })}`,
  weeksAgo: (weeks: number) =>
    weeks === 1 ? "La semaine dernière" : `Il y a ${counts(weeks, { one: "# semaine", other: "# semaines" })}`,
  inMonth: (month: string) => `En ${month}`,
  failed: "Ça ne s'est pas enregistré.",
  undoFailed: "L'annulation n'a pas marché.",
  duration: (seconds: number) => {
    const hours = Math.floor(seconds / 3600),
      minutes = Math.floor(seconds / 60);
    if (hours) return counts(hours, { one: "# heure", other: "# heures" });
    return minutes === 0 ? "Moins d'une minute" : counts(minutes, { one: "# minute", other: "# minutes" });
  },
  played: (time: string) => `Temps de jeu : ${time}`,
  out: (day: string, month: string, time: string) => `Sort le ${day === "1" ? "1er" : day} ${month}, ${time}`,
  now: "Déjà sorti",
  invited: "Tu as une invitation pour le tester",
  asked: "Tu as demandé à le tester",
  remove: "Dans ta liste de souhaits. Retirer",
  play: (game: string) => `Jouer à ${game}`,
  history: (time: string, day: string) => `${time} · ${day}`,
  about: "Ton fil apprend de ce que tu regardes, de tes parties et de là où tu appuies.",
  parent: "Tu vois les mêmes jeux que tout le monde. Quand un parent dit oui, ton fil apprend ce que tu aimes.",
  on: "Désactive ce réglage pour voir les mêmes jeux que tout le monde.",
  off: "C'est désactivé. Tu vois les mêmes jeux que tout le monde.",
  more: "Plus de",
  less: "Moins de",
  nothing: "Encore rien",
  watch: "Regarde quelques clips et il apprendra.",
  fresh: "Remettre mon fil à zéro",
  starting: "Remise à zéro",
  started: "Ton fil repart de zéro",
  again: "Ton fil recommence, comme au premier jour.",
  removeChip: (name: string) => `Retirer : ${name}`,
} satisfies YouWords;
