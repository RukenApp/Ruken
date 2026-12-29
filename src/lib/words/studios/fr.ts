import { countsIn } from "../counts.ts";
import type { StudiosWords } from "./shape.ts";

const counts = countsIn("fr");
const people = (n: number) => n === 1 ? "Juste toi" : counts(n, { one: "# personne", other: "# personnes" });
const games = (n: number) => counts(n, { one: "# jeu", other: "# jeux" });
/** "de" before a name: "de Marie", "d'Alice". */
const de = (name: string) => (/^[aeiouàâäéèêëîïôöùûüœæ]/i.test(name) ? `d'${name}` : `de ${name}`);

export const words = {
  locale: "fr",
  role: { owner: "Propriétaire", edit: "Peut modifier", numbers: "Peut voir les chiffres" },
  roleLine: {
    owner: "Tout, y compris l'équipe, les prix et le retrait d'un jeu de Ruken.",
    edit: "Pages de jeu, clips, nouveautés, succès et discussions. Un Propriétaire dit oui à chaque changement avant qu'on le vérifie. Pas l'équipe, ni les prix, ni le retrait d'un jeu.",
    numbers: "Chiffres et avis seulement. Ne peut rien modifier.",
  },
  /** The way to the team, on Your games. */
  tile: { own: "Ton propre studio", team: (role: string) => `${role} · équipe et réglages`, switch: "Tes studios", yours: "Tu travailles dans" },
  numbersOnly: "Tu peux voir les chiffres ici. Appuie sur un jeu pour voir ses chiffres et ses avis. Tu ne peux rien modifier.",
  notLive: "Il n'est pas encore en ligne, donc il n'y a ni chiffres ni avis à voir.",
  noGames: "Pas encore de jeux ici. C'est un Propriétaire qui les ajoute.",
  switch: {
    title: "Tes studios", line: "Choisis celui où tu veux travailler.", own: "Juste toi", row: (role: string, n: number) => `${role} · ${games(n)}`,
    now: "Tu travailles ici en ce moment", start: "Créer un studio", team: (studio: string) => `L'équipe ${de(studio)}`,
  },
  /** A studio Ruken paused, for its team. */
  paused: {
    title: (studio: string) => `${studio} est en pause`, closed: (studio: string) => `${studio} est fermé`, row: (role: string) => `${role} · mis en pause par Ruken`,
    askOwner: "Ses Propriétaires savent pourquoi.", stays: "Ses jeux restent où ils sont. Le studio rouvrira tout seul.", leaveLine: "S'il rouvre, un Propriétaire pourra te réinviter.",
    until: (day: string) => `Jusqu'au ${day}.`, forGood: "Il est fermé pour de bon.", why: "Pourquoi",
    reasons: {
      hateful: "Propos méchants ou haineux", sexual: "Contenu sexuel", scam: "Arnaque, ou vol d'infos personnelles", copied: "Copie du travail de quelqu'un d'autre",
      harassment: "Harcèlement", fraud: "Fraude", threats: "Menaces", other: "Non-respect de nos règles",
    },
    asked: "On va regarder à nouveau. On te le dira bientôt.", kept: "On a regardé à nouveau. Notre décision ne change pas.", help: "Demander de l'aide",
  },
  start: {
    title: "Comment s'appelle ton studio ?", line: "Un nouveau studio a sa propre page, ses jeux et son équipe. Ta page et tes jeux à toi restent comme ils sont.",
    name: "Nom du studio", address: "Son adresse", hint: (handle: string) => `Sa page : ruken.io/@${handle || "..."}`,
    go: "Créer le studio", busy: "Création", young: "Tu pourras créer un studio à 18 ans. Avant ça, un ami peut t'inviter dans le sien.",
  },
  team: {
    title: (studio: string) => `L'équipe ${de(studio)}`, count: people, back: "Tes jeux", you: (name: string) => `${name} (toi)`,
    shown: "visible sur la page", hidden: "masqué sur la page", show: "M'afficher sur la page du studio", young: "Tu n'es pas sur la page du studio tant que tu as moins de 18 ans.",
    invite: "Inviter quelqu'un", waiting: (role: string) => `${role} · en attente de réponse`, takeBack: "Annuler l'invitation", takeBackOf: (name: string) => `Annuler l'invitation de ${name}`,
    change: (name: string) => `Changer ce que ${name} peut faire`, who: "Qui peut faire quoi", page: "La page du studio",
    money: "Faire partie de l'équipe ne change jamais la part d'argent de qui que ce soit.", leave: (studio: string) => `Quitter ${studio}`,
  },
  invite: {
    title: (studio: string) => `Inviter dans ${studio}`, address: "Son nom Ruken ou son lien", example: "leo ou ruken.io/@leo", role: "Ce que cette personne peut faire",
    go: "Envoyer l'invitation", busy: "Envoi", sent: (name: string) => `Invitation envoyée à ${name}`, back: (name: string) => `Invitation de ${name} annulée`,
  },
  change: {
    title: (name: string) => `Ce que ${name} peut faire`, save: "Enregistrer", busy: "Enregistrement", remove: (name: string) => `Retirer ${name} de l'équipe`,
    owner: (name: string) => `Nommer ${name} Propriétaire ?`, ownerLine: (name: string) => `${name} pourra alors changer les prix et l'équipe, et retirer des jeux de Ruken. Tu peux revenir en arrière quand tu veux.`,
    ownerYes: "Nommer Propriétaire", keep: "Laisser comme ça",
    removeAsk: (name: string) => `Retirer ${name} de l'équipe ?`, removeLine: (name: string) => `${name} ne pourra plus ouvrir les jeux du studio. Ce que ${name} a fait reste.`, removeYes: "Retirer",
    saved: { owner: (name: string) => `${name} est maintenant Propriétaire`, edit: (name: string) => `${name} peut maintenant modifier`, numbers: (name: string) => `${name} ne peut plus que voir les chiffres` }, removed: (name: string) => `${name} ne fait plus partie de l'équipe`,
    notOwner: "Cette personne ne peut pas être Propriétaire pour le moment.", notEditor: "Cette personne ne peut que voir les chiffres pour le moment.",
  },
  leave: {
    ask: (studio: string) => `Quitter ${studio} ?`, line: "Tu ne pourras plus ouvrir ses jeux. Un Propriétaire pourra te réinviter.", yes: "Quitter", stay: "Rester dans l'équipe",
    who: (studio: string) => `Qui reprend ${studio} ?`, whoLine: "Il n'a pas d'autre Propriétaire que toi, donc quelqu'un doit s'occuper de ses jeux quand tu pars. Cette personne devient Propriétaire tout de suite, et on la prévient.",
    heir: "Devient Propriétaire. Rien d'autre ne change.",
    keep: "Donner les jeux à Ruken", keepLine: "Le studio ferme. On garde ses jeux en ligne, donc les joueurs gardent leurs sauvegardes et ce qu'ils ont acheté.",
    off: "Retirer les jeux de Ruken", offLine: "Le studio ferme. Les joueurs ne peuvent plus trouver ses jeux ni y jouer.",
    go: (name: string) => `Nommer ${name} Propriétaire et partir`, busy: "Départ", next: "Suivant",
    sure: (studio: string) => `Fermer ${studio} pour de bon ?`, sureKeep: "Sa page et son équipe disparaissent, et Ruken s'occupe de ses jeux. C'est définitif.", sureOff: "Sa page, son équipe et ses jeux disparaissent. C'est définitif.", sureYes: "Fermer",
  },
  join: {
    title: (by: string, studio: string) => `${by} t'invite à rejoindre ${studio}`,
    as: { owner: "Tu serais Propriétaire. Tu pourrais tout changer, y compris l'équipe, les prix et le retrait d'un jeu de Ruken.",
      edit: "Tu pourrais modifier : tu changes les pages de jeu, les clips, les nouveautés, les succès et les discussions, et un Propriétaire dit oui à chaque changement avant que Ruken le vérifie.",
      numbers: "Tu verrais les chiffres et les avis du studio. Tu ne pourrais rien modifier." },
    seen: "Ton nom et ta photo s'affichent sur la page du studio. Tu peux désactiver ça quand tu veux.", seenYoung: "L'équipe peut voir ton nom. Tu n'es pas sur la page du studio tant que tu as moins de 18 ans.",
    yes: (studio: string) => `Rejoindre ${studio}`, no: "Non merci", busy: "Un instant",
    gone: "Cette invitation a été annulée", goneLine: "Demande à la personne qui l'a envoyée si tu penses que c'est une erreur.", inbox: "Retour à ta boîte de réception", inboxName: "Boîte de réception",
  },
  notice: {
    asked: (by: string, studio: string) => `${by} t'invite à rejoindre ${studio}`, askedLine: "Vois ce que tu pourrais y faire",
    handed: (studio: string) => `Tu es maintenant Propriétaire ${de(studio)}`, handedLine: "Tu peux tout y changer.",
    held: (studio: string) => `Ruken a mis ${studio} en pause`, back: (studio: string) => `${studio} est de retour`, warned: (studio: string) => `${studio} a reçu un avertissement`,
    joined: (name: string) => `${name} a rejoint l'équipe`,
  },
  wrong: {
    name: "Donne-lui un nom de 1 à 40 caractères.", handle: "Utilise de 3 à 30 lettres minuscules ou chiffres.", taken: "Cette adresse est prise. Essaies-en une autre.",
    most: "Tu as déjà autant de studios qu'une personne peut en avoir.", young: "Il faut avoir 18 ans ou plus pour ça.",
    person: "Tu ne peux inviter personne avec ce nom. Vérifie l'orthographe, ou demande-lui son lien ruken.io.", notOwner: "Cette personne ne peut pas être Propriétaire pour le moment.", notEditor: "Cette personne ne peut que voir les chiffres pour le moment.",
    member: "Cette personne est déjà dans l'équipe.", asked: "Cette personne a déjà une invitation. On attend son oui.", full: "L'équipe est au complet.",
    last: "Dis d'abord qui prend la suite.", gone: "Ça a changé pendant que tu regardais. Recharge la page.", many: "Ça fait beaucoup d'un coup. Attends un moment et réessaie.",
    failed: "Ça n'a pas marché. Vérifie ton Wi-Fi ou tes données mobiles, puis réessaie.", signedOut: "Ta session est fermée. Connecte-toi et réessaie.",
  },
  cli: {
    ownStudio: "Tu travailles dans ton propre studio, qui n'a pas d'équipe. Lance npx @ruken/cli studios pour voir les autres.", noStudio: "Tu ne peux pas travailler dans un studio de ce nom. Lance npx @ruken/cli studios pour voir les tiens.",
    noInvite: "Il n'y a pas d'invitation de ce studio. Lance npx @ruken/cli invites pour voir les tiennes.", noMember: "Il n'y a personne de ce nom dans l'équipe, ou tu ne peux pas changer son rôle ici.",
    badRole: "Une personne que tu invites peut voir les chiffres, ou modifier. Nomme un Propriétaire sur ruken.io.",
    numbersOnly: "Tu ne peux que voir les chiffres dans ce studio. Demande à un Propriétaire de changer quelque chose.", ownerOnly: "Tu ne peux pas faire ça dans ce studio. Demande à un Propriétaire.",
  },
} as const satisfies StudiosWords;
