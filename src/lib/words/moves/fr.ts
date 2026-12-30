import type { MovesWords } from "./shape.ts";

export const words = {
  locale: "fr",
  title: "Déplacer un jeu vers un studio",
  back: "Tes jeux",
  /** The way there, on Your games: from their own, and from a studio. */
  row: "Déplacer un jeu vers un studio",
  bring: "Déplacer un de tes jeux ici",
  line: "Les joueurs gardent leurs sauvegardes, et le jeu garde ses avis et les personnes qui le suivent. Un jeu déjà sorti le reste.",
  which: "Quel jeu ?",
  where: "Quel studio ?",
  what: "Ce qui change",
  changes: {
    owners:
      "Les Propriétaires du studio peuvent tout y changer et lire les questions que les joueurs t'ont envoyées. Le reste de l'équipe peut voir ses chiffres, et les personnes qui peuvent modifier peuvent changer sa page.",
    page: "Sa page dit que c'est le studio qui l'a créé. Les personnes qui te suivent restent avec toi, et ce que tu as écrit dans ses discussions garde ton nom. Les personnes que tu as bloquées n'y restent pas bloquées.",
    history:
      "Son historique le suit, donc les Propriétaires et les personnes qui peuvent modifier voient ce qui a été changé et par qui. Les clés de tes propres jeux ne l'ouvrent plus, et celles du studio l'ouvrent.",
    github: "Si ses fichiers viennent de GitHub, connecte GitHub dans le studio avant d'en envoyer de nouveaux.",
  },
  go: "Déplacer",
  busy: "Déplacement",
  ask: (game: string, studio: string) => `Déplacer ${game} vers ${studio} ?`,
  askLine: "Il appartiendra alors au studio. Tu ne pourras pas le reprendre.",
  keep: "Ne pas déplacer",
  moved: "C'est fait. Le jeu est ici maintenant.",
  /** Why a game stays where it is, under its name. */
  stays: {
    waiting: "On est en train de le vérifier. Tu pourras le déplacer une fois que ce sera fini.",
    down: "Ruken l'a retiré, donc il ne peut pas être déplacé.",
    money: "Il a rapporté de l'argent, et on ne peut pas encore transférer cet argent.",
  },
  noGames: "Tu n'as pas de jeu à toi à déplacer.",
  noStudio: "Il te faut d'abord un studio. Crées-en un, puis reviens ici.",
  start: "Créer un studio",
} as const satisfies MovesWords;
