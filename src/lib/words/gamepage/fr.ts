import { countsIn } from "../counts.ts";
import { agoIn } from "../relative-time.ts";
import type { GamePageWords } from "./shape.ts";

const counts = countsIn("fr");

export const words = {
  translated: { from: "Traduit de l'anglais", original: "Afficher l'original", again: "Afficher la traduction" },
  help: (maker: string) => `Demander de l'aide à ${maker}`,
  bell: (game: string) => `Recevoir les nouveautés sur ${game}`,
  unreposted: "Repost retiré",
  comesOut: (date: string, time: string) => `Sort le ${date} à ${time}`,
  today: (time: string, hours: number, minutes: number) =>
    `Sort aujourd'hui à ${time} · dans ` +
    [
      hours && counts(hours, { one: "# heure", other: "# heures" }),
      (minutes || !hours) && counts(minutes, { one: "# minute", other: "# minutes" }),
    ]
      .filter(Boolean)
      .join(" "),
  also: "En plus",
  needsPad: "Il te faut une manette pour y jouer ici.",
  under: (size: string) => `Moins de ${size}`,
  updated: (when: string) => `Mis à jour ${when}`,
  ago: agoIn("fr", "à l'instant"),
  comes: "Sort en",
  played: "personnes y ont joué",
  noDownload: "Rien à télécharger",
  own: { title: "C'est ton jeu", line: "Tu vois ce que voient les joueurs.", edit: "Modifier dans le studio" },
  retired: "Retiré",
  few: "Moins de 10 l'ont",
  outNow: "C'est sorti ! Il était dans ta liste de souhaits.",
  report: {
    review: "Signaler cet avis",
    answer: "Signaler cette réponse",
    talk: "Signaler cette discussion",
    reply: "Signaler cette réponse",
    change: "Enregistrer",
    withdraw: "Retirer mon signalement",
    reasons: {
      not_for_kids: "Ce n'est pas pour les enfants",
      hateful: "C'est méchant ou haineux",
      scam: "C'est une arnaque ou ça demande des mots de passe",
      private_info: "Ça montre des infos privées de quelqu'un",
    },
  },
} satisfies GamePageWords;
