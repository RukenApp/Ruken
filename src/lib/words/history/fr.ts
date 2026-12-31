import { countsIn } from "../counts.ts";
import { agoIn } from "../relative-time.ts";
import type { HistoryWords } from "./shape.ts";

const counts = countsIn("fr");
/** "de" before a name: "de Marie", "d'Alice". */
const de = (name: string) => (/^[aeiouàâäéèêëîïôöùûüœæ]/i.test(name) ? `d'${name}` : `de ${name}`);

// A line of the history is a name, a space and what was done (told.ts). French verbs change with "tu", so what was done is a noun
// after a colon: "Leo : modification du nom de Moss Runner", "Toi : suppression de Moss Runner".
// An undone change is `whose` and then what. After "ta" or "la" that reads well; a name goes to the end: "la modification du nom par Leo".
const NAMED = " ▸";
const turned = (change: string) => {
  const at = change.indexOf(NAMED);
  return at < 0 ? change : `la ${change.slice(at + NAMED.length).trim()} par ${change.slice(0, at)}`;
};

export const words = {
  locale: "fr",
  ago: agoIn("fr", "à l'instant"),
  /** The studio's own page, with its rooms beside Your games. */
  rooms: {
    back: "Tes jeux",
    studio: (people: number, games: number) =>
      `Ton studio · ${people === 1 ? "juste toi" : counts(people, { one: "# personne", other: "# personnes" })} · ${counts(games, { one: "# jeu", other: "# jeux" })}`,
    tile: "Ton studio",
    tileLine: "équipe, assistants et historique",
    tileOwner: "nom, équipe, assistants et historique",
    tileOwn: "Nom, assistants IA, clés et historique",
    team: "Équipe",
    start: "Juste toi · crée un studio avec une équipe",
    asked: (names: string, n: number) =>
      n ? `${names} · ${counts(n, { one: "# invitation", other: "# invitations" })} en attente` : names,
    page: "Nom, adresse et page",
    helpers: "Assistants IA et clés",
    keys: (n: number) => (n === 0 ? "Pas encore de clés" : counts(n, { one: "# clé", other: "# clés" })),
    github: "versions depuis GitHub",
    history: "Historique",
    historyLine: "Ce qui a changé, et par qui",
  },
  page: {
    title: "Historique",
    lede: "Tout ce qui a été changé dans tes jeux, du plus récent au plus ancien. Un Propriétaire peut annuler la plupart des changements.",
    ledeOwn:
      "Ce qui a changé dans tes jeux, du plus récent au plus ancien. Tu peux annuler la plupart des changements.",
    kept: "On garde chaque changement pendant un an. Les langues et les versions au choix des joueurs n'y sont pas encore.",
    empty: "Pas encore de changements",
    emptyLine: "Ce que toi ou ton équipe changez s'affiche ici.",
    emptyOwn: "Ce que tu changes s'affiche ici.",
    see: "Voir",
    undo: "Annuler",
    undone: "Annulé",
    more: "Afficher plus",
    moreFailed: "Ça ne s'est pas chargé. Vérifie ton Wi-Fi ou tes données mobiles, puis réessaie.",
    seeOf: (title: string) => `Voir : ${title}`,
    undoOf: (title: string) => `Annuler : ${title}`,
  },
  /** `who` is a name or "You", and `what` is what they did. */
  who: {
    you: "Toi",
    left: "Quelqu'un qui a quitté l'équipe",
    yours: "Ton assistant IA",
    of: (name: string) => `L'assistant IA ${de(name)}`,
    using: (key: string) => `avec « ${key} »`,
    github: "GitHub",
  },
  /** Each follows "modification". */
  parts: {
    name: "du nom",
    one_line: "de la ligne de présentation",
    about: "du texte À propos",
    kind: "du genre de jeu",
    facts: "des infos Bon à savoir",
    other_websites: "des sites web",
    files: "des fichiers du jeu",
    age_rating: "de l'âge conseillé",
    release: "du jour de sortie",
    page_look: "des couleurs de la page",
    banner: "de la bannière",
    clips: "des clips",
    pictures: "des images",
  },
  did: {
    part: (game: string, part: string) => `: modification ${part} ${de(game)}`,
    noBanner: (game: string) => `: retrait de la bannière de la page ${de(game)}`,
    news: {
      added: (title: string) => `: ajout de la nouveauté « ${title} »`,
      changed: (title: string) => `: modification de la nouveauté « ${title} »`,
      gone: (title: string) => `: suppression de la nouveauté « ${title} »`,
    },
    extra: {
      added: (name: string) => `: ajout ${name ? de(name) : "d'un extra"} à la boutique`,
      changed: (name: string) => `: modification ${name ? de(name) : "d'un extra"}`,
      price: (name: string) => `: modification du prix ${name ? de(name) : "d'un extra"}`,
      gone: (name: string) => `: suppression ${name ? de(name) : "d'un extra"}`,
      off: (name: string) => `: retrait ${de(name)} de la boutique`,
      on: (name: string) => `: retour ${de(name)} dans la boutique`,
    },
    award: {
      added: (name: string) => `: ajout du succès « ${name} »`,
      changed: (name: string) => `: modification du succès « ${name} »`,
      gone: (name: string) => `: suppression du succès « ${name} »`,
      off: (name: string) => `: retrait du succès « ${name} »`,
    },
    sent: (version: string | null, game: string) =>
      version ? `: envoi de la version ${version} ${de(game)}` : `: envoi ${de(game)} en vérification`,
    used: (version: string, back: boolean) => `: ${back ? "retour" : "passage"} à la version ${version}`,
    state: {
      draft: (game: string) => `: ajout ${de(game)}`,
      taken_off: (game: string) => `: retrait ${de(game)} de Ruken`,
      live: (game: string) => `: retour ${de(game)} sur Ruken`,
      thrown_away: (game: string) => `: suppression ${de(game)}`,
    },
    joined: ": arrivée dans l'équipe",
    undid: (whose: string, what: string) => `: annulation de ${whose}${turned(what)}`,
    yourOwn: "ta",
    their: (name: string) => name + NAMED,
    nobodys: "la",
    /** What was undone, in few words. Each is feminine, for "ta" and "la". */
    change: {
      extra: (name: string) => `modification ${name ? de(name) : "d'un extra"}`,
      price: (name: string) => `modification du prix ${name ? de(name) : "d'un extra"}`,
      award: (name: string) => `modification de « ${name} »`,
      news: (title: string) => `modification de « ${title} »`,
      part: (part: string) => `modification ${part}`,
    },
  },
  line: {
    ok: (who: string) => (who === "Toi" ? "tu as dit oui" : `${who} a dit oui`),
    checked: "vérifié par Ruken",
    waits: "les joueurs ne l'ont pas encore",
    role: (role: string) => role,
    team: "à changer dans Équipe",
    arrow: (before: string, after: string) => `${before} → ${after}`,
  },
  seen: {
    before: "avant",
    after: "après",
    empty: "Encore rien",
    gone: "Supprimé",
    done: "Fermer",
    game: "Jeu",
    inStore: "Dans la boutique",
    outOfStore: "Hors de la boutique",
    title: (change: string) => turned(change)[0]!.toUpperCase() + turned(change).slice(1),
    name: "Nom",
    words: "Ce qui est écrit",
    price: "Prix",
    lastDay: "Dernier jour",
    how: "Comment l'obtenir",
    secret: "Secret",
    yes: "Oui",
    no: "Non",
    update: "Nouveauté",
    colours: "Couleurs et police du titre",
    own: "Couleurs de Ruken",
  },
  undo: {
    ask: (change: string) => `Annuler ${turned(change)} ?`,
    now: "Les joueurs voient tout de suite ce qu'il y avait avant. Revenir en arrière ne demande pas de vérification. Ton équipe le voit dans l'Historique.",
    nowOwn:
      "Les joueurs voient tout de suite ce qu'il y avait avant. Revenir en arrière ne demande pas de vérification.",
    unsent: "Les joueurs n'ont jamais eu ce changement, donc rien ne change pour eux.",
    check:
      "Ce qu'il y avait avant attend sur le jeu jusqu'à ce que tu l'envoies en vérification. D'ici là, les joueurs gardent ce qu'ils ont.",
    yes: "Oui, annuler",
    keep: "Garder",
    busy: "Annulation",
    failed: "L'annulation n'a pas marché. Vérifie ton Wi-Fi ou tes données mobiles, puis réessaie.",
    done: "Tout est redevenu comme avant.",
    waits: "Tout est redevenu comme avant. Envoie-le en vérification depuis l'écran du jeu.",
  },
  wrong: {
    newer:
      "Ça a encore changé depuis, donc on ne peut pas l'annuler d'ici. Annule d'abord le changement le plus récent, ou modifie-le sur le jeu.",
    sendYourself:
      "Cette clé peut modifier tes jeux, mais pas les envoyer en vérification. Regarde ce qui est nouveau dans le Studio, et envoie-le de là.",
    many: "Attends une minute et réessaie.",
    closed: "On ne trouve pas ça.",
  },
  cli: {
    row: (id: number | null, title: string, line: string, undo: boolean) =>
      `${id === null ? "" : `#${id} `}${title}\n    ${line}${undo ? " · peut être annulé" : ""}`,
    none: "Pas encore de changements.",
    undone: "Tout est redevenu comme avant. Si les joueurs avaient le changement, envoie le jeu en vérification.",
  },
} as const satisfies HistoryWords;
