import { countsIn } from "../counts.ts";
import type { StoreWords } from "./shape.ts";

const counts = countsIn("fr");
/** "de" before a name: "de Marie", "d'Alice". */
const de = (name: string) => (/^[aeiouàâäéèêëîïôöùûüœæ]/i.test(name) ? `d'${name}` : `de ${name}`);
const retry = "Réessayer";
const connection = "Vérifie ton Wi-Fi ou tes données mobiles, puis réessaie.";
const failed = "Ça n'a pas marché. " + connection;
const unsure = "On n'a pas pu savoir si ça a marché. " + connection;
const back = "Retour à la boutique";
const keeps = "Tout ce que tu as acheté reste à toi.";

export const words = {
  title: "Boutique",
  pass: "Pass de saison",
  extra: "Un extra",
  tile: {
    from: (maker: string) => `Extras ${de(maker)}`,
    all: (count: number) => (count === 1 ? "1 extra" : `Voir les ${count} extras`),
    none: "Pas encore d'extras",
    noneLine: (maker: string) => `${maker} n'en a pas ajouté.`,
  },
  buy: (price: string) => `Acheter · ${price}`,
  buyPass: (name: string, price: string) => `Acheter ${name} · ${price}`,
  owned: "Tu l'as déjà",
  until: (day: string) => `Jusqu'au ${day}`,
  over: "Cette saison est terminée. Les personnes qui l'ont achetée gardent tous les niveaux.",
  page: {
    more: "Plus d'extras",
    once: "Tu paies une seule fois. Rien ne se renouvelle, et c'est à toi pour de bon.",
    noRefunds: "Les extras ne sont pas remboursables, alors vérifie avant d'acheter.",
    failed: "La boutique ne s'est pas chargée",
    failedLine: connection,
    retry,
  },
  paused: "Les achats sont suspendus pour un moment.",
  // What the buy card says besides its own words.
  card: {
    opened: (game: string) => `${game} a ouvert cette fenêtre.`,
    noRefund: "Cet achat n'est pas remboursable.",
    back,
    unsure: "On n'a pas pu savoir si ça a marché. Vérifie à nouveau pour terminer : tu ne paieras pas deux fois.",
    check: "Vérifier à nouveau",
    checking: "Vérification",
    askHelp: "Quelque chose n'a pas marché avec ce paiement. Demande à l'Aide.",
    changed: "Cet extra a changé depuis que tu l'as ouvert. Regarde-le bien avant de payer.",
    gone: "Il n'est plus dans la boutique.",
    older: "Cet extra a changé après le début de ton paiement. Tu paies le prix qu'il avait au début.",
    test: "C'est un test. Personne ne paie.",
    signIn: (name: string) =>
      `Comme ça, ${name} reste lié à ton compte. Après ta connexion, tu reviens directement à l'achat.`,
    // Over a game, joining first.
    join: (game: string) => `Il faut rejoindre Ruken pour acheter ça. L'inscription ferme ${game}.`,
    stay: "Rester dans le jeu",
    // Until real payments are in, a test card and a test wallet stand where Coinflow's own form will be.
    testCard: "Choisis une carte de test",
    works: "Une carte qui marche",
    turnedDown: "Une carte refusée",
    walletYes: "Accepter",
    walletNo: "Refuser",
  },
  // The paused card in a game.
  playing: {
    extras: "Les extras",
    failed: "Les extras ne se sont pas chargés",
    failedLine: connection,
    retry,
    keep: "Continuer à jouer",
    whole: "Toute la boutique",
    back: "Retour aux extras",
  },
  // The small note over a game.
  note: {
    bought: (name: string) => `${name} est à toi`,
    achievement: "Succès",
    have: (percent: string) => `${percent} des joueurs l'ont`,
    few: "Moins de 10 joueurs l'ont",
    fresh: "Nouveau",
    freshLine: "Nouveau jeu, donc pas encore de chiffres",
    test: "Juste un test. Rien n'est conservé.",
  },
  own: {
    count: (extras: number) => counts(extras, { one: "# extra", other: "# extras" }),
    none: "Encore aucun",
    bought: (day: string) => `Acheté le ${day}`,
    play: "Jouer",
    gone: (game: string) => `${game}, plus sur Ruken`,
    everywhere: "À toi sur chaque téléphone, tablette et ordinateur où tu te connectes.",
    older: "Certaines choses que tu possèdes sont pour quand tu auras l'âge.",
  },
  membership: {
    title: "Abonnement",
    member: "Tu es membre",
    cancelled: "Résilié",
    not: "Pas membre",
    // Beside Membership in Settings, only while it is true.
    now: "Gratuit pour l'instant",
    free: "Gratuit jusqu'au lancement",
    freeLine: "Après le lancement, c'est 9,99 $US par mois. Rien n'est facturé sans ton accord.",
    paid: (price: string) => `${price} par mois`,
    next: (day: string) => `Prochain paiement le ${day}`,
    until: (day: string) => `Tu es membre jusqu'au ${day}`,
    untilLine: "Plus rien n'est facturé. " + keeps,
    none: "Rejoins Ruken pour jouer",
    join: "Rejoindre Ruken",
    again: "Me réabonner",
    cancel: {
      go: "Résilier l'abonnement",
      ask: "Résilier ton abonnement ?",
      keep: "Garder mon abonnement",
      sending: "Résiliation",
      failed,
      unsure,
      paid: (day: string) => `Tu restes membre jusqu'au ${day}, et plus rien n'est facturé.`,
      paidLine: keeps + " Reviens quand tu veux.",
      free: `Ton abonnement s'arrête maintenant. ${keeps} Reviens quand tu veux.`,
    },
    refund: {
      go: "Demander un remboursement",
      ask: (price: string) => `Récupérer les ${price} de ce mois ?`,
      line: "L'argent revient sur ton moyen de paiement, et ton abonnement s'arrête maintenant. Les extras et les pass de saison restent à toi, et ne sont pas remboursables.",
      // Two payments for the same days, and only one goes back.
      lineStays:
        "L'argent revient sur ton moyen de paiement. Un autre paiement couvre ces jours, donc tu restes membre. Les extras et les pass de saison ne sont pas remboursables.",
      yes: (price: string) => `Récupérer mes ${price}`,
      sending: "Envoi",
      failed,
      unsure,
      back: "Retour",
      started: "Un remboursement est en cours, et n'est pas encore terminé.",
      // The provider said no. Trying again starts a new one.
      refused: "On n'a pas pu te rembourser, donc rien n'a changé. Réessaie plus tard, ou demande à l'Aide.",
      title: "Remboursement",
      done: (price: string) => `Remboursement de ${price} en cours`,
      doneLine: "Ton abonnement est terminé. " + keeps,
      stays: "Un autre paiement couvre ces jours, donc tu es toujours membre.",
      only: "Seul l'abonnement est remboursable. Les extras et les pass de saison ne le sont pas.",
    },
  },
} satisfies StoreWords;
