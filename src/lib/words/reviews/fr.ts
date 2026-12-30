import { countsIn } from "../counts.ts";
import type { ReviewWords } from "./shape.ts";

const counts = countsIn("fr");

export const words = {
  changeShort: "Modifier",
  beKind: "Reste sympa. D'autres vont lire ça.",
  saveFailed: "Ça ne s'est pas enregistré.",
  checkConnection: "Vérifie ton Wi-Fi ou tes données mobiles, puis réessaie.",
  title: "Avis",
  mine: "Ton avis",
  write: "Écrire un avis",
  change: "Modifier ton avis",
  save: "Enregistrer",
  remove: "Supprimer mon avis",
  pick: "Choisis une étoile",
  missing: "Choisis d'abord le nombre d'étoiles.",
  stars: ["pas pour moi", "ça va", "bien", "vraiment bien", "j'adore"],
  friend: "Le conseillerais-tu à un ami ?",
  yes: "Oui",
  no: "Non",
  helpful: "Utile ?",
  posted: "Ton avis est en ligne",
  saved: "C'est enregistré",
  deleted: "Ton avis est supprimé",
  failed: "Ce n'est pas parti.",
  how: "Combien d'étoiles ?",
  post: "Publier mon avis",
  thought: "Qu'en as-tu pensé ?",
  placeholder: "Qu'est-ce qui t'a plu ? Qu'est-ce qui pourrait être mieux ?",
  maker: "Auteur",
  makerNote: "Tu ne peux pas donner d'avis sur ton propre jeu.",
  count: (n: number) => counts(n, { one: "# avis", other: "# avis" }),
  allCount: (n: number) => (n === 1 ? "Tous les avis" : `Tous les avis (${counts(n, { other: "#" })})`),
  time: (s: number) =>
    s < 3600
      ? counts(Math.floor(s / 60), { one: "# minute", other: "# minutes" })
      : counts(Math.floor(s / 3600), { one: "# heure", other: "# heures" }),
  played: (time: string) => "Temps de jeu : " + time,
  show: (time: string) => "Montrer mon temps de jeu : " + time,
  picked: (stars: string, description: string) => stars + " : " + description,
  takenDown: "Ruken a retiré ce message.",
  none: "Pas encore d'avis",
  loadFailed: "Les avis ne se sont pas chargés",
  all: "Tous les avis",
  more: "Afficher plus d'avis",
  noScore: "Pas encore de note",
  threshold: "La note s'affiche à partir de 3 avis.",
  fresh: "Nouveau",
  loved: "Les joueurs l'adorent",
  fromPlaytest: "A joué pendant le test",
  changed: "modifié",
  keepPlaying: "Continuer à jouer",
  sort: {
    helpful: "Les plus utiles",
    newest: "Les plus récents",
    lowest: "Les moins bons d'abord",
    playtest: "Des testeurs",
  },
  wait: (minutes: number) =>
    `Tu pourras écrire un avis après 15 minutes de jeu. Encore ${counts(minutes, { one: "# minute", other: "# minutes" })}.`,
  recommend: (percent: number) => `${percent} % le conseilleraient à un ami`,
} as const satisfies ReviewWords;
