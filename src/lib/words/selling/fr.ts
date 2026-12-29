import { countsIn, type Counted } from "../counts.ts";
import type { SellingWords } from "./shape.ts";

const counts = countsIn("fr");
/** "de" before a name: "de Marie", "d'Alice". */
const de = (name: string) => (/^[aeiouàâäéèêëîïôöùûüœæ]/i.test(name) ? `d'${name}` : `de ${name}`);
const connection = "Vérifie ton Wi-Fi ou tes données mobiles, puis réessaie.";
const change = "Modifier";
const checked = "Les changements sont vérifiés avant que les joueurs les voient.";
const send = "Faire vérifier";
const asked = "On te préviendra dans ta boîte du Studio quand ce sera vérifié.";
const letters = (used: number, most: number) => `${used} sur ${most} caractères.`;
const step = (now: number, all: number) => `Question ${now} sur ${all}`;

export const words = {
  copy: "Copier", change, connection, back: "Retour", next: "Suivant", later: "Finir plus tard", send, letters, step,
  failed: "Ça n'a pas marché. Réessaie.", missing: "On ne trouve pas ça.", wait: "Attends une minute et réessaie.",
  state: {
    draft: "Pas terminé", waiting: "En attente de vérification", sent_back: "À corriger", live: "En ligne", retired: "Retiré",
    in_store: "Dans la boutique", over: "Saison terminée", off: "Hors de la boutique",
  },
  goOn: (question: number) => `reprends à la question ${question}`,
  store: {
    title: "Boutique", add: "Ajouter un extra",
    line: (game: string) => `Ce que les joueurs peuvent acheter pour ${game}. Tu peux retirer un extra de la boutique quand tu veux. Les personnes qui l'ont acheté le gardent.`,
    empty: "Rien dans la boutique pour le moment", emptyLine: "Vends des niveaux en plus, un nouveau mode ou un pass de saison. Les joueurs achètent une fois et le gardent.",
    tile: (selling: number, waiting: number) => `${selling} dans la boutique${waiting ? ` · ${waiting} en attente de vérification` : ""}`,
    noRefunds: "Les joueurs ne peuvent pas se faire rembourser un extra, donc on vérifie chaque extra avant qu'il entre dans la boutique.",
    notOpen: "Les joueurs verront ta boutique quand les achats ouvriront.", ruken: "Ta boutique est fermée pendant qu'on examine des signalements.",
    gameOff: "Ton jeu est retiré de Ruken, donc sa boutique aussi. Remets-le d'abord en ligne.",
    failed: "Ta boutique ne s'est pas chargée", sold: ((count, n) => `${count} ${n < 2 ? "vendu" : "vendus"}`) as Counted, yours: (amount: string) => `${amount} pour toi après les frais`, fresh: "nouveau", unnamed: "Pas encore de nom", full: "Un jeu peut avoir 20 extras.",
    until: (day: string) => `jusqu'au ${day}`,
  },
  kinds: {
    keep: { name: "Quelque chose à garder", line: "Des niveaux, un mode, des chapeaux. Acheté une fois, gardé pour toujours." },
    pass: { name: "Un pass de saison", line: "Tout ce que tu ajoutes jusqu'à un jour que tu choisis. Acheté une fois, jamais renouvelé." },
  },
  extra: {
    kind: "Que vends-tu ?", untilWhen: "Jusqu'à quel jour ?", otherDay: "Un autre jour",
    passLine: (day: string) => `Tout ce que tu ajoutes jusqu'au ${day} est dans le pass. Après ce jour, les personnes qui l'ont acheté gardent tout.`,
    name: "Comment ça s'appelle ?", nameHint: "Les joueurs voient ce nom dans ta boutique.", code: "Son code :",
    says: "Que reçoivent les joueurs ?", picture: "Ajouter une image", newPicture: "Changer l'image", noPicture: "Retirer l'image", none: "Pas d'image",
    price: (name: string) => `Combien coûte ${name} ?`, youGet: (cut: string) => `Tu reçois environ ${cut}`,
    cut: (cut: string, price: string) =>
      `Tu reçois environ ${cut} sur chaque vente à ${price}. Les frais de carte et les taxes sont retirés d'abord, puis tu gardes 70 %. Tu peux changer le prix plus tard.`,
    last: "Vérifie, puis envoie", lastLine: "Les joueurs ne peuvent pas se faire rembourser un extra, donc une personne vérifie que celui-ci marche avant qu'il entre dans la boutique.",
    rows: { kind: "Type", name: "Nom", says: "Ce que reçoivent les joueurs", picture: "Image", price: "Prix", lastDay: "Dernier jour" },
    waiting: (name: string) => `${name} attend une vérification`, asked, toStore: "Retour à la boutique", checked, sentBack: "Pourquoi on l'a renvoyé", change: "Ton changement",
    off: "Retirer de la boutique", offAsk: (name: string) => `Retirer ${name} de la boutique ?`, offYes: "Retirer", offNo: "Laisser",
    offLine: (count: number) => "Plus personne ne pourra l'acheter. " +
      (count === 0 ? "" : counts(count, { one: "La personne qui l'a acheté le garde. ", other: "Les # personnes qui l'ont acheté le gardent. " })) + "Tu peux le remettre quand tu veux.",
    offDone: (name: string) => `${name} n'est plus dans la boutique.`, on: "Remettre dans la boutique",
    remove: "Supprimer cet extra", removeAsk: "Supprimer cet extra ?", removeChange: "Supprimer ce changement", removeChangeAsk: "Supprimer ce changement ?",
  },
  wrong: {
    kind: "Choisis ce que tu vends.", lastDay: "Choisis un jour entre aujourd'hui et dans un an.", name: "Donne-lui un nom de 1 à 40 caractères.",
    code: "Un code contient des lettres minuscules, des chiffres et des tirets, 40 au plus.", codeUsed: "Ton jeu utilise déjà ce code. Choisis un autre nom ou un autre code.",
    noCode: "Ce nom n'a ni lettre de A à Z ni chiffre pour en faire un code. Donne-lui un code toi-même, comme frog-island.",
    codeSent: "Son code ne peut plus changer une fois envoyé en vérification, car ton jeu l'utilise peut-être.",
    says: "Dis ce que reçoivent les joueurs, en 300 caractères au plus.", price: (prices: string) => `Choisis un de ces prix : ${prices}.`,
    noChange: "Il n'y a aucun changement à supprimer. Utilise take-off pour retirer cet extra de la boutique.",
    onlyRetire: "Il n'y a aucun changement à supprimer. Un succès déjà sorti ne peut pas être supprimé, seulement retiré.",
    notOut: "Personne ne peut encore obtenir celui-ci, alors supprime-le plutôt.", retired: "Celui-ci est retiré, donc il ne peut plus changer.",
    how: "Dis comment l'obtenir, en 80 caractères au plus.", secret: "Est-il secret jusqu'à ce qu'un joueur l'obtienne ? Dis oui ou non.",
    unfinished: "Réponds d'abord à toutes les questions.", nothingToSend: "Il n'y a aucun changement à envoyer. Modifie-le d'abord.", notSent: "Envoie d'abord ton jeu en vérification.",
    changed: "Ça a changé pendant que tu étais ici. Recharge la page.",
  },
  achievements: {
    title: "Succès", add: "Ajouter un succès", starting: "Nouveau succès", line: "Ton jeu prévient Ruken quand un joueur en obtient un. Copie son code dans ton jeu.",
    empty: "Pas encore de succès", emptyLine: "Donne aux joueurs un but à atteindre, comme « Ramasse 100 pièces ». Ton jeu prévient Ruken quand ils y arrivent.",
    closed: "Tu ne peux pas encore envoyer de succès en vérification. Ce que tu as créé est enregistré.",
    gameOff: "Ton jeu est retiré de Ruken, donc personne ne peut vérifier ça. Remets-le d'abord en ligne.",
    tile: (live: number, waiting: number) => `${live} en ligne${waiting ? ` · ${waiting} en attente de vérification` : ""}`,
    full: "Un jeu peut avoir 100 succès. Les succès retirés ne comptent pas.", failed: "Tes succès ne se sont pas chargés", have: "l'ont", fresh: "Nouveau", secret: (name: string) => `Succès secret : ${name}`,
    secretLine: "Caché jusqu'à ce qu'un joueur l'obtienne", kept: "Les joueurs qui l'ont le gardent", how: "Comment ton jeu prévient Ruken",
    name: "Comment s'appelle-t-il ?", code: "Son code :", codeLine: "Ton jeu envoie ça quand un joueur l'obtient.",
    earn: (name: string) => `Comment un joueur obtient-il « ${name} » ?`, earnHint: "Les joueurs voient ça sous le nom.",
    hide: (name: string) => `Garder « ${name} » secret jusqu'à ce qu'un joueur l'obtienne ?`, hideYes: "Oui, le garder secret",
    hideYesLine: "Chaque joueur voit « Succès caché » jusqu'à ce qu'il l'obtienne.", hideNo: "Non, le montrer", hideNoLine: "Les joueurs voient son nom et comment l'obtenir.",
    share: (percent: string) => `${percent} des joueurs l'ont.`, rows: { name: "Nom", how: "Comment l'obtenir", secret: "Secret", code: "Code" },
    isSecret: "Oui, jusqu'à ce qu'un joueur l'obtienne", isShown: "Non, les joueurs le voient", checked, asked, waiting: (name: string) => `${name} attend une vérification`,
    retire: "Retirer ce succès", retireAsk: (name: string) => `Retirer ${name} ?`,
    retireLine: "Les joueurs qui l'ont le gardent. Plus personne ne pourra l'obtenir. Tu ne peux pas le faire revenir.", retireChange: "Le changement que tu y as fait est supprimé aussi.", retireYes: "Retirer", retireNo: "Garder",
    toRoom: "Retour aux succès", remove: "Supprimer ce succès", removeAsk: "Supprimer ce succès ?", removeChange: "Supprimer ce changement", removeChangeAsk: "Supprimer ce changement ?",
  },
  kit: {
    title: "Kit Ruken", line: "De petits éléments que ton jeu peut utiliser. Ajoute une ligne, puis prends ce qu'il te faut.", guide: "Mode d'emploi",
    guideTo: (piece: string) => `Mode d'emploi : ${piece}`, tile: "Succès, fenêtre d'achat", tileClosed: "Fenêtre d'achat, pause et son",
    failed: "Ce que tu as installé ne s'est pas chargé", first: "Mets-la avant le script de ton jeu.", setUp: (count: number) => counts(count, { one: "# installé.", other: "# installés." }),
    achievements: "Ton jeu envoie une ligne quand un joueur en obtient un.", card: "La fenêtre d'achat", cardLine: "Ouvre ta boutique dans le jeu.",
    events: "Événements pour les Chiffres", eventsLine: "Dis-nous quand un niveau commence et finit, pour voir où les joueurs s'arrêtent.",
    lines: {
      earn: "Mets ça là où un joueur l'obtient.", buy: "Mets ça sur un bouton d'achat dans ton jeu. Ruken demande au joueur avant qu'il paie.",
      owns: "C'est vrai une fois que le joueur l'a. C'est faux tant que Ruken n'a pas répondu, alors demande à chaque fois que tu as besoin de le savoir.", event: "Mets ça là où ça se passe.", stat: "Envoie un score ou un temps sous forme de nombre entier.",
      onpause: "Arrête ton jeu tant que paused vaut true.", onmute: "Coupe ton son tant que muted vaut true. Ruken affiche un bouton Son une fois que ton jeu a cette ligne.",
    },
    example: (code: string) => `${code} est un exemple. Mets ton propre code à la place.`,
    awardCodes: "Trouver le code de chaque succès", extraCodes: "Trouver le code de chaque extra", pauses: "Pause et son",
    pause: "Si ton jeu ne s'arrête pas quand Ruken le met en pause, il continue derrière le menu.",
    add: "En ajouter un", stat: "Un meilleur score ou temps", event: "Quelque chose qui se passe", name: "C'est quoi ?",
    lower: "Le plus bas gagne", higher: "Le plus haut gagne", stop: "Arrêter", stopped: "Arrêté",
    full: "Un jeu peut avoir 20 stats et événements, y compris ceux que tu as arrêtés.", closed: "Tu ne peux pas encore ajouter de stats ni d'événements.",
    yours: "Tes stats et événements", better: "Qu'est-ce qui est mieux ?", toOne: (does: string, name: string) => `${does} : ${name}`, stopAsk: (name: string) => `Arrêter ${name} ?`,
    stopLine: "Plus rien n'est conservé pour lui. Ses chiffres restent dans Chiffres, et tu peux le relancer.", keep: "Ne pas l'arrêter", again: "Relancer",
  },
  numbers: {
    most: "Le plus obtenu", rarest: "Le plus rare", stats: "Meilleurs scores et temps", events: "Ce qui se passe dans ton jeu",
    people: (shown: string, n: number) => n < 2 ? `${shown} personne` : `${shown} personnes`, times: (shown: string) => `${shown} fois`, middle: (value: string) => `Valeur médiane : ${value}`,
    none: "Encore rien", earned: "Tu as gagné", fees: "Grâce aux extras, après les frais",
  },
  // The check by a person at Ruken, and one game's store turned off.
  check: {
    extra: "Un extra", achievement: "Succès", language: "Langue", edition: "La version", locked: "Verrouillé", unlocked: "Déverrouillé", now: "Dans la boutique maintenant", waiting: "En attente",
    play: "Joue avec l'extra verrouillé, puis déverrouillé.", earn: "Obtiens-le dans le jeu. Une note s'affiche quand le jeu envoie le code.",
    editionPlay: "Joue à cette version depuis le début. Cherche ce que ses réponses ne disent pas.",
    editionRows: { says: "Ce que lisent les joueurs", age: "Âge", files: "Ses fichiers", content: "Ce que son auteur dit qu'elle contient", scan: "Ce que notre analyse a trouvé" },
    editionPlays: { live: "Ses fichiers sont ceux que les joueurs ont maintenant. Seuls son texte ou ses réponses ont changé.", waiting: "Les joueurs n'ont pas encore ces fichiers." },
    editionBytes: (size: string) => `${size} en tout`, newFiles: "Ses fichiers",
    letInVersion: { new: (name: string) => `Accepter ${name} ? Les joueurs peuvent la choisir tout de suite.`, change: (name: string) => `Accepter les changements de ${name} ? Les joueurs les ont tout de suite.` },
    plays: { live: "C'est la version que les joueurs ont maintenant.", waiting: "C'est la version qui attend une vérification. Le jeu n'est pas encore sorti." },
    // True of one that players can't see yet, too: its game may not be out, or its maker took it out of the store.
    letIn: { new: (name: string) => `Accepter ${name} ? Ton oui compte tout de suite.`, change: (name: string) => `Accepter les changements de ${name} ? Ton oui compte tout de suite.` },
    noKit: "Ce jeu n'utilise pas le kit Ruken.", why: "Pourquoi le renvoyer ?", note: "Dis-en plus à son auteur", accepted: "Accepté.",
    returned: "C'est renvoyé. On a prévenu son auteur.", reason: "Choisis une raison.", old: "Son auteur l'a modifié. Regarde le nouveau.",
    noGame: "Il n'y a aucune version de ce jeu à laquelle jouer, donc ça ne peut pas encore être accepté. Renvoie-le, ou attends les fichiers du jeu.",
    closed: "Ruken n'accepte pas encore de succès. Celui-ci peut attendre, ou tu peux le renvoyer.",
    over: "Cette saison est déjà terminée. Renvoie-le pour que son auteur choisisse un nouveau dernier jour.",
  },
  off: {
    title: "Boutique", go: "Fermer sa boutique", ask: (game: string) => `Fermer la boutique ${de(game)} ?`,
    line: (game: string, maker: string) => `Personne ne peut commencer à acheter les extras ${de(game)} tant qu'elle n'est pas rouverte. Un paiement déjà commencé peut encore aller au bout. ` +
      `Les joueurs gardent ce qu'ils ont acheté, et le jeu reste en ligne. ` +
      `${maker} voit : « Ta boutique est fermée pendant qu'on examine des signalements. »`,
    why: "Pourquoi ?", by: (who: string, when: string) => `Boutique fermée · par ${who} · ${when}. Les joueurs gardent ce qu'ils ont acheté.`, on: "Rouvrir sa boutique",
  },
} satisfies SellingWords;
