import type { GetHelpWordsShape } from "./shape.ts";

/** "de" before a name: "de Marie", "d'Alice". */
const de = (name: string) => (/^[aeiouàâäéèêëîïôöùûüœæ]/i.test(name) ? `d'${name}` : `de ${name}`);

export const words = {
  locale: "fr",
  title: (maker: string) => `Demander de l'aide à ${maker}`,
  hint: "Son équipe voit ton message. L'équipe de Ruken le voit si l'un de vous le signale. La réponse arrive dans ta boîte de réception.",
  topics: { wont_start: "Il ne démarre pas", save: "Ma sauvegarde", other: "Autre chose" },
  happened: "Que s'est-il passé ?",
  pick: "Choisis le sujet",
  say: "Raconte ce qui s'est passé",
  send: (name: string) => `Envoyer à ${name}`,
  sending: "Envoi",
  retry: "Réessayer",
  failed: "Ce n'est pas parti. Vérifie ton Wi-Fi ou tes données mobiles, puis réessaie.",
  sent: (maker: string) => `Envoyé à ${maker}`,
  sentHint: "La réponse arrivera dans ta boîte de réception.",
  done: "Terminé",
  /** Under a question that nobody can write in any more. It doesn't say why, as that would tell where the other one lives. */
  shut: "On ne peut plus envoyer de messages ici.",
  thread: {
    title: "Ta question",
    hint: (maker: string) =>
      `Toi et l'équipe ${de(maker)} voyez ces messages. L'équipe de Ruken les voit si l'un de vous le signale.`,
    hidden: "Cette réponse a été retirée.",
    hiddenMessage: "Ce message a été retiré.",
    checking: "On vérifie ce message.",
    sent: (maker: string) =>
      `${maker} a reçu ta question. On te préviendra dans ta boîte de réception quand la réponse arrivera.`,
    add: "Ajouter quelque chose",
    waiting: (maker: string) => `${maker} n'a pas répondu depuis 2 jours.`,
    waitingHint: "Tu peux ajouter quelque chose, ou regarder dans l'Aide.",
    help: "Aide",
    ask: "Demander plutôt à Ruken",
    fix: "C'est réglé",
    reply: "Répondre",
    report: "Signaler cette réponse",
    replyTo: (maker: string) => `Répondre à ${maker}`,
    addTo: "Compléter ta question",
    write: "Écris ici…",
    failed: "Ce n'est pas parti. Ton texte est toujours là.",
    fixed: (maker: string) => `Tant mieux si c'est réglé. On a prévenu ${maker}.`,
    reopen: "J'ai encore besoin d'aide",
    loadFailed: "Ta question ne s'est pas chargée",
  },
  answer: {
    title: (player: string) => `${player} a besoin d'aide`,
    hint: (player: string) =>
      `${player} et ton équipe voient ces messages. L'équipe de Ruken les voit si l'un de vous le signale. Ta réponse arrive dans la boîte de réception ${de(player)}.`,
    details: (game: string, topic: string, time: string) => `${game} · ${topic} · ${time}`,
    write: (player: string) => `Écris à ${player}`,
    sending: "Envoi…",
    failed: "Ce n'est pas parti. Vérifie ton Wi-Fi ou tes données mobiles, puis réessaie.",
    sent: (player: string) => `C'est dans la boîte de réception ${de(player)}.`,
    sentHint: (player: string) => `Si ${player} te répond, ça s'affiche dans ta boîte du Studio.`,
    back: "Retour à la boîte du Studio",
    report: "Signaler ce message",
  },
  report: {
    title: "Qu'est-ce qui ne va pas ?",
    reasons: {
      hateful: "C'est méchant ou haineux",
      scam: "Ça me demande mon mot de passe ou de l'argent",
      spam: "C'est du spam",
      other: "Autre chose",
    },
    note: "Dis-nous ce qui ne va pas (tu peux laisser vide)",
    send: "Envoyer le signalement",
    thanks: "Merci de nous l'avoir dit",
    sent: "Quelqu'un chez Ruken va regarder. Ta question reste ouverte.",
    sentMaker: "Quelqu'un chez Ruken va regarder. On te préviendra dans ta boîte du Studio.",
  },
  /** Under the line that says who sees the chat, while our AI checks messages. */
  checks: {
    all: "Notre IA cherche dans les messages les arnaques et ce qui peut nuire à un enfant. Elle peut masquer un message de ce genre, et l'équipe de Ruken voit alors ce message-là.",
    harm: "Notre IA cherche dans les messages ce qui peut nuire à un enfant. Elle peut masquer un message de ce genre, et l'équipe de Ruken voit alors ce message-là.",
  },
} as const satisfies GetHelpWordsShape;
