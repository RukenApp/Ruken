import type { UsingWords } from "./shape.ts";

export const words: UsingWords = {
  locale: "fr",
  title: "Utiliser Ruken en tant que",
  open: name => `${name}. Utiliser Ruken avec un autre compte`,
  you: "Toi",
  news: n => (n === 1 ? "1 nouveauté" : `${n} nouveautés`),
  start: "Créer un nouveau studio",
  yours:
    "Tes jeux, tes sauvegardes et tes réglages restent à toi, quel que soit le compte avec lequel tu utilises Ruken.",
  failed: "Ça n'a pas marché. Vérifie ton Wi-Fi ou tes données, puis réessaie.",
  gone: "Tu ne peux plus utiliser Ruken en tant que ce studio.",
  changed: {
    title: "Cette page n'est plus à jour",
    line: "Le compte avec lequel tu utilises Ruken a changé après son ouverture, donc rien n'a été enregistré.",
    go: "La recharger",
  },
  team: "Seuls les Propriétaires et les personnes qui peuvent modifier voient ça.",
  followBack: "Suivre en retour",
  level: {
    owner: studio => `Tout : l'équipe, les prix, sa page et son nom, et utiliser Ruken en tant que ${studio}.`,
    edit: studio =>
      `Utilise Ruken en tant que ${studio} : suivre, aimer, enregistrer et lire sa boîte de réception. Les changements des jeux attendent le oui d'un Propriétaire.`,
    numbers: studio => `Voit les chiffres. Ne peut pas utiliser Ruken en tant que ${studio}.`,
  },
  did: {
    title: "Ce que l'équipe a fait",
    way: "Qui a suivi, aimé, enregistré et changé quoi",
    today: "Aujourd'hui",
    yesterday: "Hier",
    left: "Quelqu'un qui a quitté l'équipe",
    follow: (who, whom) => (who ? `${who} a commencé à suivre ${whom}` : `Tu as commencé à suivre ${whom}`),
    unfollow: (who, whom) => (who ? `${who} ne suit plus ${whom}` : `Tu ne suis plus ${whom}`),
    like: (who, game) => (who ? `${who} a aimé ${game}` : `Tu as aimé ${game}`),
    unlike: (who, game) => (who ? `${who} a retiré son j'aime de ${game}` : `Tu as retiré ton j'aime de ${game}`),
    save: (who, game) => (who ? `${who} a enregistré ${game}` : `Tu as enregistré ${game}`),
    unsave: (who, game) =>
      who ? `${who} a retiré ${game} des jeux enregistrés` : `Tu as retiré ${game} des jeux enregistrés`,
    as: studio => `en tant que ${studio}`,
    only: studio =>
      `Seuls les Propriétaires et les personnes qui peuvent modifier voient ça. Les autres voient seulement ${studio}.`,
    empty: "Rien pour le moment",
    emptyLine: "Ce que l'équipe suit, aime, enregistre et change s'affiche ici.",
  },
};
