import { countsIn } from "../counts.ts";
import type { ChangesWords } from "./shape.ts";

const counts = countsIn("fr");
const who = (name: string | null) => name ?? "Quelqu'un";
/** "de" before a name: "de Marie", "d'Alice". */
const de = (name: string) => (/^[aeiouàâäéèêëîïôöùûüœæ]/i.test(name) ? `d'${name}` : `de ${name}`);

export const words = {
  locale: "fr",
  /** Who changed it. Null is someone who left the team. */
  title: {
    page: (name: string | null, game: string) => `${who(name)} a modifié la page ${de(game)}`,
    first: (name: string | null, game: string) => `${who(name)} veut envoyer ${game} en vérification`,
    /** Nobody asked, or an Owner sent it back already. */
    new: (game: string) => `Ce qui est nouveau dans ${game}`,
    award: (name: string | null, award: string, game: string) => `${who(name)} a écrit « ${award} » pour ${game}`,
    language: (name: string | null, language: string, game: string) =>
      `${who(name)} a ajouté une langue à ${game} : ${language}`,
  },
  needs: "Il faut ton accord avant qu'on le vérifie.",
  needsLine: "Il faut l'accord d'un Propriétaire avant qu'on vérifie",
  look: "Regarder",
  page: {
    lede: "Regarde bien. Une fois que tu dis oui, on vérifie avant que les joueurs le voient.",
    back: "Tes jeux",
    yes: "Oui, faire vérifier",
    busy: "Envoi",
    no: (name: string | null) => (name === null ? "Renvoyer" : `Renvoyer à ${name}`),
    before: "avant",
    nothing: "avant (rien n'a été enlevé)",
    change: (name: string | null) => (name === null ? "le changement" : `le changement ${de(name)}`),
    empty: "Encore rien",
    pictures: (n: number) => counts(n, { one: "# nouvelle image", other: "# nouvelles images" }),
    clips: (n: number) => counts(n, { one: "# nouveau clip", other: "# nouveaux clips" }),
    allPictures: "Images",
    allClips: "Tous les clips",
    noPicture: "Plus d'image",
    tells: "Les personnes qui te suivent l'apprennent dès que c'est publié.",
    files: "Nouveaux fichiers du jeu",
    clip: (n: number) => `Clip n° ${n}`,
    see: (n: number) => `Image ${n}`,
    banner: "Image de bannière",
    colours: "Couleurs et police du titre",
    post: (title: string) => `Nouveauté : ${title}`,
    getting: "Ce clip n'est pas encore prêt.",
    deal: "Accepte d'abord le contrat des auteurs",
    failed: "Ça n'a pas marché. Vérifie ton Wi-Fi ou tes données mobiles, puis réessaie.",
  },
  sendBack: {
    title: (name: string | null) => (name === null ? "Le renvoyer ?" : `Le renvoyer à ${name} ?`),
    line: (name: string | null) =>
      name === null
        ? "Dis ce qu'il faut changer. Ton équipe le voit sur le jeu."
        : `Dis à ${name} ce qu'il faut changer. ${name} le voit dans la boîte du Studio.`,
    label: "Que faut-il changer ?",
    letters: (n: number, most: number) => `${n} sur ${most} caractères`,
    yes: "Renvoyer",
    busy: "Envoi",
    done: (name: string | null) =>
      name === null ? "C'est renvoyé." : `C'est renvoyé à ${name}. ${name} voit pourquoi dans la boîte du Studio.`,
    /** In a team that sends no notes: for the Owner, and what whoever asked reads in place of one. */
    quiet: "Les notes sont désactivées pour cette équipe. Dis directement à la personne ce qu'il faut changer.",
    instead: "Les notes sont désactivées pour cette équipe. Demande à un Propriétaire ce qu'il faut changer.",
  },
  sent: "Envoyé en vérification. On te préviendra dans ta boîte du Studio.",
  /** For whoever changed it, on the game. */
  mine: {
    ask: "Demander l'accord d'un Propriétaire",
    again: "Redemander",
    asked: "En attente de l'accord d'un Propriétaire. Tu peux encore le modifier.",
    unasked: "Les joueurs voient encore l'ancienne version. Demande à un Propriétaire quand tu as fini.",
    by: (name: string) => `Modifié par ${name}`,
    back: (name: string | null) => (name === null ? "Un Propriétaire l'a renvoyé" : `${name} l'a renvoyé`),
    files: "C'est un Propriétaire qui ajoute les fichiers du jeu et les sites web qu'il utilise.",
    checking: "Ruken est en train de le vérifier. Tu pourras le modifier à nouveau après.",
    draftAsked: "En attente de l'accord d'un Propriétaire",
    awardAsked: "En attente de l'accord d'un Propriétaire. Tu peux encore le modifier.",
    up: "Un Propriétaire peut retirer ce que les joueurs voient déjà.",
    unsent:
      "C'est enregistré. Ça attend avec les autres changements. Envoie-les depuis l'écran du jeu, dans le Studio.",
    saved: "C'est enregistré. Demande l'accord d'un Propriétaire sur l'écran du jeu, dans le Studio.",
  },
  inbox: {
    back: (name: string | null, what: string) =>
      name === null ? `C'est à corriger : ${what}` : `${name} t'a renvoyé ${what}`,
    page: (game: string) => `la page ${de(game)}`,
    award: (award: string) => `« ${award} »`,
    language: (language: string, game: string) => `${language} pour ${game}`,
  },
  yourGames:
    "Ici, tu peux modifier : tu changes les pages de jeu, les clips, les nouveautés, les succès, les langues et les discussions, et un Propriétaire donne son accord à chaque changement. Seul un Propriétaire ajoute un jeu.",
  wrong: {
    owner: "Seul un Propriétaire peut faire ça.",
    checking: "Ruken est en train de le vérifier. Tu pourras le modifier à nouveau après.",
    up: "Les joueurs voient déjà ça. Demande à un Propriétaire de le retirer.",
    changed: "Ça a changé pendant que tu regardais. Regarde à nouveau.",
    why: "Dis ce qu'il faut changer.",
    long: "Limite-toi à 300 caractères.",
    gone: "Rien ici n'attend l'accord d'un Propriétaire pour le moment.",
    off: "Un Propriétaire a retiré ce jeu de Ruken, donc seul un Propriétaire peut le modifier maintenant.",
    left: "Tu ne peux plus modifier ce jeu.",
    award: "Regarde ce qui est écrit dans le Studio, et envoie-le de là.",
    look: "Quelqu'un d'autre dans ton équipe a aussi modifié ce jeu. Regarde ce qui est nouveau sur le jeu dans le Studio, et envoie-le de là.",
  },
  cli: {
    ok: (game: string) => `${game} est envoyé en vérification.`,
    back: "C'est renvoyé.",
    none: "Rien dans ce studio n'attend l'accord d'un Propriétaire.",
    ownStudio: "Tu travailles dans ton propre studio, donc rien n'y demande l'accord d'un Propriétaire.",
  },
} as const satisfies ChangesWords;
