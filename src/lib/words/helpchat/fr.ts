import type { HelpChatWordsShape } from "./shape.ts";

const someone = (name: string | null) => (name ? `${name}, de Ruken,` : "Une personne de Ruken");

export const words = {
  locale: "fr",
  title: "Demander à Ruken",
  lede: "L'assistant de Ruken, une IA, répond en premier. Une personne de Ruken prend le relais si tu en as besoin.",
  first: "Pour quoi as-tu besoin d'aide ?",
  write: "Écris ici…",
  back: "Répondre à Ruken",
  more: "Ajouter quelque chose",
  reply: "Répondre",
  send: "Envoyer à Ruken",
  sending: "Envoi",
  retry: "Réessayer",
  notSent: "Ce n'est pas parti. Ton texte est toujours là.",
  notDone: "Ça n'a pas marché. Vérifie ton Wi-Fi ou tes données mobiles, puis réessaie.",
  many: "Ça fait beaucoup de messages pour une journée. Tu pourras écrire à nouveau demain.",
  you: "Toi",
  helper: "Assistant de Ruken",
  ai: "IA",
  thinking: "L'assistant écrit",
  person: (name: string | null) => (name ? `${name}, de Ruken` : "Une personne de Ruken"),
  from: (title: string) => `En savoir plus : ${title}`,
  /** What the helper says when the pages don't have it. */
  unknown:
    "Je ne sais pas répondre à ça. Peux-tu m'en dire un peu plus ? Ou appuie sur « J'ai encore besoin d'aide », et une personne de Ruken répondra.",
  failed: "L'assistant n'a pas pu répondre",
  check: "Vérifie ton Wi-Fi ou tes données mobiles, puis réessaie.",
  loadFailed: "Ta conversation ne s'est pas chargée",
  waits:
    "Une personne de Ruken a maintenant ta question. Sa réponse arrivera ici, et on te préviendra dans ta boîte de réception.",
  has: (name: string) => `${name} s'en occupe. On te préviendra dans ta boîte de réception quand la réponse arrivera.`,
  fix: "C'est réglé",
  still: "J'ai encore besoin d'aide",
  fixed: "Tant mieux si c'est réglé. Merci de nous l'avoir dit.",
  closed: "Cette conversation est terminée.",
  another: "Demander autre chose",
  report: "Signaler cette réponse",
  reported: "Quelqu'un chez Ruken va regarder. Ta question reste ouverte.",
  /** In the inbox. */
  answered: (name: string | null) => `${someone(name)} a répondu à ta question`,
  about: (question: string) => `Demander à Ruken · « ${question} »`,
} as const satisfies HelpChatWordsShape;
