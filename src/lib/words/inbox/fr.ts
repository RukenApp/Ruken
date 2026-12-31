import { countsIn } from "../counts.ts";
import type { InboxWordsShape } from "./shape.ts";

const counts = countsIn("fr");
/** "de" before a name: "de Marie", "d'Alice". */
const de = (name: string) => (/^[aeiouàâäéèêëîïôöùûüœæ]/i.test(name) ? `d'${name}` : `de ${name}`);

/** `e` is the ending a feminine thing gives the words about it. */
const decision = (thing: string, e: "" | "e" = "") => ({
  taken_down: `${thing} que tu as signalé${e} a été retiré${e}. Merci.`,
  left_up: `${thing} que tu as signalé${e} reste en ligne, car nos règles sont respectées. Merci de nous l'avoir dit.`,
});

/** One country's help line. */
const help = (how: string, danger: string, call: string, text?: string) => ({
  line: `Tu n'as pas à traverser ça sans aide. Tu peux parler tout de suite à une personne formée, ${how}. Si tu es en danger en ce moment, appelle le ${danger}.`,
  call: `Appeler le ${call}`,
  callTo: call.replaceAll(" ", ""),
  text: text && `Écrire au ${text}`,
  textTo: text?.replaceAll(" ", ""),
});

export const words = {
  locale: "fr",
  title: "Boîte de réception",
  alerts: "Alertes",
  everything: "Tout",
  answers: "Réponses",
  games: "Jeux",
  new: "Nouveau",
  earlier: "Plus ancien",
  more: "Afficher plus",
  loading: "Chargement",
  retry: "Réessayer",
  shown: (n: number) => counts(n, { one: "# notification affichée", other: "# notifications affichées" }),
  empty: "Rien ici pour le moment",
  emptyHint: "Quand un jeu que tu suis a du nouveau, ou que Ruken a quelque chose à te dire, ça s'affiche ici.",
  noAnswers: "Pas encore de réponses",
  noGames: "Pas encore de nouvelles des jeux",
  failed: "Ta boîte de réception ne s'est pas chargée",
  check: "Vérifie ton Wi-Fi ou tes données mobiles, puis réessaie.",
  signedOut: "Ta boîte de réception",
  signInHint: "Connecte-toi pour voir les nouvelles des jeux que tu suis.",
  signIn: "Se connecter",
  makeAccount: "Créer un compte",
  parentAgreed: "Ton parent a dit oui",
  learns: "Ton fil apprend maintenant quels jeux tu aimes.",
  parentDeclined: "Ton parent a dit non",
  same: "Tu vois toujours les mêmes jeux que tout le monde. Tu peux redemander depuis « Ton fil » sur ta page.",
  talkReply: (name: string) => `${name} t'a répondu dans une discussion`,
  talk: (game: string, title: string) => `${game} · « ${title} »`,
  helpAnswer: (maker: string) => `${maker} a répondu à ta question`,
  reviewAnswer: (maker: string) => `${maker} a répondu à ton avis`,
  review: (game: string, n: number) => `${game} · ton avis à ${counts(n, { one: "# étoile", other: "# étoiles" })}`,
  playtest: (game: string) => `Tu peux tester ${game}`,
  accepted: (maker: string) => `${maker} a dit oui.`,
  invited: (maker: string) => `C'est une invitation ${de(maker)}.`,
  out: (game: string) => `${game} est sorti`,
  wished: "Il était dans ta liste de souhaits.",
  likedReview: (name: string, n: number) =>
    n === 1
      ? `${name} aime ton avis`
      : counts(n, { one: "# personne aime ton avis", other: "# personnes aiment ton avis" }),
  likedTalk: (name: string, n: number) =>
    n === 1
      ? `${name} aime ta discussion`
      : counts(n, { one: "# personne aime ta discussion", other: "# personnes aiment ta discussion" }),
  likedAnswer: (name: string, n: number) =>
    n === 1
      ? `${name} aime ta réponse`
      : counts(n, { one: "# personne aime ta réponse", other: "# personnes aiment ta réponse" }),
  update: (game: string) => `${game} a une mise à jour`,
  follower: (name: string) => `${name} te suit maintenant`,
  page: (handle: string) => `ruken.io/@${handle}`,
  shared: (name: string) => `${name} t'a envoyé une discussion`,
  report: "On a regardé ton signalement",
  outcomes: {
    game: decision("Le jeu"),
    review: decision("L'avis"),
    talk: decision("La discussion", "e"),
    answer: decision("La réponse", "e"),
    reply: decision("La réponse", "e"),
    help_answer: decision("La réponse", "e"),
  },
  // What a person at Ruken sends someone who may want to hurt themselves. Staff read it before they send it.
  care: {
    title: "Un message de l'équipe de Ruken",
    lines: ["Bonjour. On a lu ce que tu as écrit, et c'est bien que tu l'aies dit. Tu n'auras pas d'ennuis pour ça."],
    /** Who to call, by country. Someone whose country has none here gets the first. PARLER, for `canada`, was read on jeunessejecoute.ca on 2026-12-29. */
    help: {
      US: help("gratuitement, jour et nuit : appelle le 988 ou envoie un SMS au 988", "911", "988", "988"),
      AU: help(
        "jour et nuit : appelle Lifeline au 13 11 14, ou envoie un SMS au 0477 13 11 14",
        "000",
        "13 11 14",
        "0477 13 11 14",
      ),
      NZ: help("gratuitement, jour et nuit : appelle le 1737 ou envoie un SMS au 1737", "111", "1737", "1737"),
      JP: help(
        "gratuitement : appelle le 0120-279-338, ou le 0120-279-226 depuis Fukushima. On y répond en japonais jour et nuit. Pour demander l'anglais ou une autre langue, appuie sur 2 entre 10 h du matin et 10 h du soir",
        "119",
        "0120-279-338",
      ),
    },
    canada:
      "Si tu es jeune, tu peux aussi appeler Kids Help Phone (Jeunesse, J'écoute) au 1-800-668-6868, ou envoyer PARLER par SMS au 686868.",
    more: [
      "Si tu peux, parles-en à un parent ou à un autre adulte de confiance.",
      "Ce message vient des personnes qui travaillent chez Ruken. On ne peut pas lire de réponse ici, alors appelle l'un des numéros ci-dessus ou envoie un SMS.",
    ],
    /** The last of those where the line takes calls alone. */
    callOnly:
      "Ce message vient des personnes qui travaillent chez Ruken. On ne peut pas lire de réponse ici, alors appelle le numéro ci-dessus.",
  },
  refund: (price: string) => `Remboursement de ${price} en cours`,
  refundLine: "L'argent revient sur ton moyen de paiement.",
  told: {
    page_report_left_up: "On a regardé une page que tu as signalée",
    page_report_taken_down: "On a regardé une page que tu as signalée",
    page_taken_down: "Ruken a retiré ta page",
    page_back: "Ta page est de nouveau en ligne",
    picture_refused: "On n'a pas pu utiliser ta nouvelle image",
    picture_back: "Ta nouvelle image est en ligne",
    link_refused: "On n'a pas pu utiliser un de tes liens",
    link_back: "Ton lien est en ligne",
    post_hidden: "On a masqué quelque chose que tu as publié, en attendant qu'une personne regarde",
    post_back: "C'est de nouveau en ligne",
    message_taken_down: "On a retiré quelque chose que tu as écrit",
    strike: "Tu as reçu un avertissement",
    hold: "Ton compte a été mis en pause",
    hold_lifted: "Ton compte est rétabli",
    appeal_changed: "On a regardé à nouveau et changé notre décision",
    appeal_kept: "On a regardé à nouveau",
  },
  toldBanner: {
    picture_refused: "On n'a pas pu utiliser ta nouvelle bannière",
    picture_back: "Ta nouvelle bannière est en ligne",
  },
  toldOther: "Il y a des nouvelles de Ruken",
  toldMore: {
    page_report_left_up: "Elle respecte nos règles. Merci de nous l'avoir dit.",
    page_report_taken_down: "Elle est retirée. Merci.",
    appeal_kept: "Notre décision ne change pas.",
    picture_refused: "Tu peux en choisir une autre.",
  },
  pickAgain: "Tu peux utiliser cette image. Choisis-la à nouveau.",
  why: (reason: string) => `Raison : ${reason}`,
  whys: {
    sexual: "contenu sexuel.",
    hateful: "propos méchants ou haineux.",
    copied: "copie de quelqu'un d'autre.",
    scam: "arnaque ou lien dangereux.",
    spam: "spam ou messages en masse.",
    harassment: "harcèlement.",
    child_safety: "quelque chose qu'on n'autorise pas.",
    fraud: "fraude.",
    threats: "menaces.",
    not_for_kids: "pas adapté aux enfants.",
    private_info: "infos privées de quelqu'un.",
    other: "quelque chose qu'on n'autorise pas.",
  },
  pings: {
    title: "Tes notifications",
    hint: "Tout s'affiche dans ta boîte de réception. Choisis ce qui allume la cloche.",
    answers: "Les réponses qu'on t'envoie",
    answersHint: "À tes avis, discussions et questions",
    playtests: "Invitations à tester",
    playtestsHint: "Quand un auteur t'accepte",
    wishlist: "Sorties de ta liste de souhaits",
    updates: "Mises à jour des jeux que tu suis",
    updatesHint: "Nouvelles versions et actualités",
    likes: "J'aime et nouveaux followers",
    followers: "Nouveaux followers",
    failed: "Ça ne s'est pas enregistré. Réessaie.",
  },
} as const satisfies InboxWordsShape;
