import type { ParentsWords } from "./shape.ts";

export const words = {
  from: " · le lien qu'on a envoyé",
  ask: (name: string) => `Ruken peut-il apprendre quels jeux plaisent à ${name} ?`,
  about: (name: string, age: number | null) =>
    `${name}${age === null ? "" : ` a ${age} ans et`} te demande ton accord. Ruken est un site où l'on regarde de courts clips de jeux et où l'on joue à de petits jeux dans le navigateur.`,
  ifYes: "Si tu dis oui",
  ifNo: "Si tu dis non",
  learn: (name: string) => `Ruken apprend quels jeux plaisent à ${name} et en montre d'autres du même genre.`,
  same: (name: string) => `${name} peut quand même regarder et jouer, avec les mêmes jeux que tout le monde.`,
  note: "Si tu dis oui, tu pourras dire non plus tard avec ce même lien.",
  yes: "Oui, c'est d'accord",
  no: "Non merci",
  said: (date: string) => `Tu as dit oui le ${date}.`,
  change: "Finalement, dire non",
  thanksYes: "Merci, tu as dit oui",
  thanksNo: "Merci, tu as dit non",
  yesDone: (name: string) =>
    `Ruken peut maintenant apprendre quels jeux plaisent à ${name}. Tu peux fermer cette page. Pour changer ta réponse, rouvre le même lien.`,
  held: "Ton oui est enregistré. Tu peux fermer cette page. Pour changer ta réponse, rouvre le même lien.",
  noDone: (name: string) =>
    `${name} peut quand même regarder et jouer, avec les mêmes jeux que tout le monde. Tu peux fermer cette page.`,
  gone: "Ce lien ne marche plus",
  ended:
    "Ton ado t'a peut-être envoyé un lien plus récent, a supprimé son compte ou a eu 18 ans. Tu peux fermer cette page.",
  failed: "Ça n'a pas marché. Vérifie ton Wi-Fi ou tes données mobiles, puis réessaie.",
} satisfies ParentsWords;
