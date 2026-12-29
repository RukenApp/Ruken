import type { EditionWords } from "./shape.ts";

export const words = {
  /** On the game's page. */
  pick: {
    title: "Quelle version ?", everyone: "Pour tout le monde", usual: "La version habituelle", line: (game: string) => `${game}, comme la plupart des gens y jouent.`, play: "Jouer",
  },
  card: {
    title: "Versions au choix des joueurs", everyone: "Pour tout le monde", these: "Ces fichiers", its: "Ses propres fichiers", noFiles: "Pas encore de fichiers",
    from: (branch: string) => `branche ${branch}`, main: "branche principale", adults: "adultes seulement", all: "pour tout le monde",
    ages: (name: string) => `${name} : ses propres réponses sur l'âge`, must: "Le résultat doit être 18+", says: (age: string) => `Résultat : ${age}`,
    answer: "Répondre", change: "Modifier", changeOf: (name: string) => `Modifier ${name}`, add: "Ajouter une version",
    line: "Ajoutes-en autant que tu veux, chacune avec son nom et ses fichiers. Les joueurs choisissent à laquelle jouer. Une version pour adultes ne s'affiche " +
      "qu'aux personnes qui ont prouvé leur âge, et seul un auteur de 18 ans ou plus peut en envoyer une. Notre équipe regarde chacune avant sa mise en ligne. " +
      "Les clips et les images sont les mêmes pour toutes, alors fais en sorte qu'ils conviennent à tout le monde.",
    failed: "Tes autres versions ne se sont pas chargées. Réessaie dans une minute.",
  },
  add: {
    title: "Ajouter une version", name: "Comment s'appelle-t-elle ?", nameHint: "Par exemple Version non censurée.",
    line: "Qu'est-ce qui change, en quelques mots ?", lineHint: "Les joueurs lisent ça au moment de choisir. Par exemple : Plus de sang et des boss plus effrayants.",
    who: "Pour qui est-elle ?", everyone: "Tout le monde", everyoneLine: "Toutes les personnes à qui elle convient d'après tes réponses peuvent la choisir.",
    adults: "Adultes seulement", adultsLine: "Seules les personnes qui ont prouvé avoir 18 ans ou plus la voient.",
    young: "Seul un auteur de 18 ans ou plus peut en ajouter une pour adultes.", go: "Ajouter",
  },
  page: {
    words: "Nom et texte", files: "Ses fichiers", filesNone: "Choisis d'où viennent ses fichiers.", get: "Récupérer ces fichiers", getting: "Récupération…", got: "Fichiers récupérés.",
    ages: "Ce qu'elle contient", agesNone: "Dis-nous ce qu'elle contient, et on en déduit l'âge.", save: "Enregistrer", saved: "C'est enregistré.",
    send: "Faire vérifier", sending: "Envoi…", again: "Renvoyer", play: "Essayer",
    left: "Avant de pouvoir l'envoyer", needs: { files: "Ajoute ses fichiers.", ages: "Dis ce qu'elle contient.", live: "Mets d'abord ton jeu sur Ruken." },
    waiting: "Notre équipe regarde", waitingLine: "Notre équipe regarde chaque version avant sa mise en ligne. Si tu la modifies maintenant, renvoie-la.",
    waitingAdults: "Notre équipe regarde chaque version 18+ avant sa mise en ligne. Seuls les adultes qui ont prouvé leur âge y ont accès.",
    live: "En ligne", liveLine: "Les joueurs peuvent la choisir dès maintenant.", newer: "Tu l'as modifiée. Les joueurs gardent ce qu'ils ont jusqu'à ce que tu l'envoies et qu'on dise oui.",
    draft: "Pas encore envoyée", sentBack: "À corriger", sent: (days: string) => `Envoyée ${days}`, since: (days: string) => `Reçue par les joueurs ${days}`,
    off: "Supprimer", ask: (name: string) => `Supprimer ${name} ?`, askLine: "Ses fichiers sont supprimés, et plus personne ne peut y jouer. C'est définitif.",
    keep: "Garder", failed: "Ça ne s'est pas enregistré. Réessaie.", back: "Versions", from: (where: string) => `depuis ${where}`,
  },
  wrong: {
    name: "Saisis un nom de 3 à 40 caractères.", same: "Tu as déjà une version avec ce nom. Choisis-en un autre.",
    line: "Dis ce qui change, en 60 caractères au plus.", who: "Dis pour qui elle est.",
    fixed: "Les joueurs ont déjà cette version, donc son public ne change plus. Ajoute plutôt une autre version.",
    adult: "Seul un auteur de 18 ans ou plus peut avoir une version pour adultes.",
    young: "Cette version est pour adultes, donc son résultat doit être 18+. Le tien est plus bas. Fais-en une version pour tout le monde, ou change tes réponses.",
    old: "Le résultat est 18+, et cette version est pour tout le monde. Ajoutes-en plutôt une pour adultes.",
    files: "Ajoute d'abord ses fichiers.", ages: "Dis d'abord ce qu'elle contient.", live: "Tu pourras l'envoyer une fois ton jeu sur Ruken.",
    sites: "Les sites web utilisés par ton jeu ont changé. Récupère à nouveau les fichiers de cette version, puis envoie-la.",
    nothing: "Les joueurs ont déjà ça. Change d'abord quelque chose.", missing: "On ne trouve pas cette version.", many: "Ça fait déjà 20 versions. Supprimes-en une d'abord.",
    invalid: "Ça n'a pas marché. Réessaie.",
  },
} satisfies EditionWords;
