import { countsIn } from "../counts.ts";
import { agoIn } from "../relative-time.ts";
import type { GamePageWords } from "./shape.ts";

const counts = countsIn("fr");

export const words = {
  translated: { from: "Traduit de l'anglais", original: "Afficher l'original", again: "Afficher la traduction" },
  gameReport: {
    title: "Signaler ce jeu",
    signedOut: "Connecte-toi pour signaler un jeu.",
    own: "Tu ne peux pas signaler ton propre jeu.",
    limited: "Tu as envoyé trop de signalements. Réessaie plus tard.",
    failed: "On n'a pas pu retrouver ton signalement. Réessaie.",
    saved: "Tu as signalé ce jeu.",
    change: "Enregistrer",
    withdraw: "Retirer mon signalement",
    kept: "On n'a pas pu retirer ton signalement. Réessaie.",
    note: "Dis-nous-en plus (ce n'est pas obligatoire)",
    thanks: "Merci.",
    soon: "On va regarder ça.",
  },
  playtestNotes: {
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
  },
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
