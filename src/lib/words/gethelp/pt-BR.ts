import type { GetHelpWordsShape } from "./shape.ts";

export const words = {
  locale: "pt-BR",
  title: (maker: string) => `Pedir ajuda a ${maker}`,
  hint: "A equipe do jogo vê sua mensagem. A equipe do Ruken vê se um de vocês denunciar. A resposta chega na sua caixa de entrada.",
  topics: { wont_start: "Não abre", save: "Meu progresso", other: "Outra coisa" },
  happened: "O que aconteceu?", pick: "Escolha o assunto", say: "Conte o que aconteceu",
  send: (name: string) => `Enviar para ${name}`, sending: "Enviando", retry: "Tentar de novo",
  failed: "Não foi enviado. Confira o Wi‑Fi ou os dados móveis e tente de novo.",
  sent: (maker: string) => `Enviado para ${maker}`, sentHint: "A resposta vai chegar na sua caixa de entrada.", done: "Pronto",
  /** Under a question that nobody can write in any more. It doesn't say why, as that would tell where the other one lives. */
  shut: "Não dá mais para enviar mensagens aqui.",
  thread: {
    title: "Sua pergunta", hint: (maker: string) => `Você e a equipe de ${maker} veem isto. A equipe do Ruken vê se um de vocês denunciar.`,
    hidden: "Esta resposta foi tirada do ar.", hiddenMessage: "Esta mensagem foi tirada do ar.", checking: "Estamos analisando esta mensagem.",
    sent: (maker: string) => `${maker} recebeu. Vamos avisar na sua caixa de entrada quando houver resposta.`,
    add: "Contar mais", waiting: (maker: string) => `${maker} não responde há 2 dias.`,
    waitingHint: "Você pode contar mais ou procurar na Ajuda.", help: "Ajuda", ask: "Perguntar ao Ruken",
    fix: "Isso resolveu", reply: "Responder", report: "Denunciar esta resposta",
    replyTo: (maker: string) => `Responder a ${maker}`, addTo: "Contar mais na sua pergunta",
    write: "Escreva aqui…", failed: "Não foi enviado. O que você escreveu ainda está aqui.",
    fixed: (maker: string) => `Que bom que resolveu. Avisamos ${maker}.`,
    reopen: "Ainda preciso de ajuda", loadFailed: "Sua pergunta não carregou",
  },
  answer: {
    title: (player: string) => `${player} precisa de ajuda`,
    hint: (player: string) => `${player} e sua equipe veem isto. A equipe do Ruken vê se um de vocês denunciar. Sua resposta vai para a caixa de entrada de ${player}.`,
    details: (game: string, topic: string, time: string) => `${game} · ${topic} · ${time}`,
    write: (player: string) => `Escreva para ${player}`, sending: "Enviando…",
    failed: "Não foi enviado. Confira o Wi-Fi ou os dados móveis e tente de novo.",
    sent: (player: string) => `Está na caixa de entrada de ${player}.`,
    sentHint: (player: string) => `Se ${player} responder, aparece na sua caixa de entrada do Estúdio.`,
    back: "Voltar à caixa de entrada do Estúdio", report: "Denunciar esta mensagem",
  },
  report: {
    title: "O que tem de errado?",
    reasons: { hateful: "É ofensivo ou de ódio", scam: "Pede minha senha ou dinheiro", spam: "É spam", other: "Outra coisa" },
    note: "Conte o que está errado (pode deixar em branco)", send: "Enviar denúncia", thanks: "Obrigado por avisar",
    sent: "Alguém do Ruken vai olhar. Sua pergunta continua aberta.",
    sentMaker: "Alguém do Ruken vai olhar. Vamos avisar na sua caixa de entrada do Estúdio.",
  },
  /** Under the line that says who sees the chat, while our AI checks messages. `harm` is for when it can't hide a scam: then only the harm is said. */
  checks: {
    all: "Nossa IA verifica as mensagens em busca de golpes e de perigo para crianças. Ela pode esconder uma mensagem assim, e então a equipe do Ruken vê essa mensagem.",
    harm: "Nossa IA verifica as mensagens em busca de perigo para crianças. Ela pode esconder uma mensagem assim, e então a equipe do Ruken vê essa mensagem.",
  },
} satisfies GetHelpWordsShape;
