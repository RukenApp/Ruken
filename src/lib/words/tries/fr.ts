import type { TryWords } from "./shape.ts";

export const words = {
  title: "Essaie-le d'abord",
  back: (game: string) => `Retour à ${game}`,
  lede: (game: string) => `Joue à ${game} exactement comme les joueurs, sur n'importe quel téléphone ou ordinateur.`,
  team: "Il n'y a que toi et tes testeurs qui pouvez ouvrir ce lien.",
  you: "Il n'y a que toi qui peux ouvrir ce lien.",
  /** The same two for a studio's game. */
  owners: {
    team: "Il n'y a que toi, les autres Propriétaires et tes testeurs qui pouvez ouvrir ce lien.",
    you: "Il n'y a que toi et les autres Propriétaires qui pouvez ouvrir ce lien.",
  },
  days: "Il marche pendant 7 jours.",
  stopped: "Ce lien ne marche plus",
  renew: "Un lien d'essai marche pendant 7 jours. Crées-en un nouveau à partager.",
  make: "Créer un nouveau lien",
  failed: "Ça n'a pas marché. Réessaie.",
  copy: "Copier",
  play: "Jouer ici",
  point: "Pointe l'appareil photo de ton téléphone ici",
  opens: "Ça ouvre le jeu sur ton téléphone.",
  code: (game: string) => `Code QR qui ouvre ${game} sur ton téléphone`,
  /** The bar under the game. */
  bar: "C'est un essai. Ce que tu gagnes ou achètes ici n'est pas conservé.",
  /** The way there from Check it, then send, and from a game's home. */
  phone: "Essayer sur un téléphone",
  hint: "Joues-y sur un téléphone avant les joueurs",
  only: "Seuls les testeurs peuvent y jouer pour l'instant",
  soon: (game: string) => `${game} n'est pas encore sorti.`,
  ask: (maker: string) => `Tu peux demander à ${maker} de te laisser le tester.`,
  /** Under Made with, where a game's files are chosen. */
  guide: "Petit guide",
  askUs: "Un doute ? Demande-nous",
  asking: "Demander à tester",
  see: "Voir le jeu",
  old: "Un lien d'essai marche pendant 7 jours. Demandes-en un nouveau à la personne qui te l'a envoyé.",
  find: "Trouver un jeu",
} satisfies TryWords;
