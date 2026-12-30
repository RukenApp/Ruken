import type { HelpChatWordsShape } from "./shape.ts";

const person = (name: string | null) => (name ? `${name}, do Ruken` : "Uma pessoa do Ruken");

export const words = {
  locale: "pt-BR",
  title: "Perguntar ao Ruken",
  lede: "O assistente do Ruken, uma IA, responde primeiro. Uma pessoa do Ruken assume se você precisar.",
  first: "Com o que você precisa de ajuda?",
  write: "Escreva aqui…",
  back: "Responder ao Ruken",
  more: "Contar mais",
  reply: "Responder",
  send: "Enviar ao Ruken",
  sending: "Enviando",
  retry: "Tentar de novo",
  notSent: "Não foi enviado. Seu texto continua aqui.",
  notDone: "Não deu certo. Confira o Wi-Fi ou os dados móveis e tente de novo.",
  many: "São muitas mensagens para um dia só. Você pode escrever de novo amanhã.",
  you: "Você",
  helper: "Assistente do Ruken",
  ai: "IA",
  thinking: "O assistente está escrevendo",
  person,
  from: (title: string) => `Leia mais: ${title}`,
  /** What the helper says when the pages don't have it. */
  unknown:
    "Essa eu não sei. Pode me contar um pouco mais? Ou toque em Ainda preciso de ajuda, e uma pessoa do Ruken responde.",
  failed: "O assistente não conseguiu responder",
  check: "Confira o Wi-Fi ou os dados móveis e tente de novo.",
  loadFailed: "Sua conversa não carregou",
  waits: "Sua pergunta agora está com uma pessoa do Ruken. Ela responde aqui, e avisamos na sua caixa de entrada.",
  has: (name: string) => `Sua pergunta está com ${name}. Avisamos na sua caixa de entrada quando houver resposta.`,
  fix: "Isso resolveu",
  still: "Ainda preciso de ajuda",
  fixed: "Que bom que deu certo. Obrigado por avisar.",
  closed: "Esta conversa acabou.",
  another: "Fazer outra pergunta",
  report: "Denunciar esta resposta",
  reported: "Alguém do Ruken vai olhar. Sua pergunta continua aberta.",
  /** In the inbox. */
  answered: (name: string | null) =>
    name ? `${name}, do Ruken, respondeu à sua pergunta` : "Uma pessoa do Ruken respondeu à sua pergunta",
  about: (question: string) => `Perguntar ao Ruken · "${question}"`,
} as const satisfies HelpChatWordsShape;
