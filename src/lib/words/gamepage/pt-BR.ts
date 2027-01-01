import { countsIn } from "../counts.ts";
import { agoIn } from "../relative-time.ts";
import type { GamePageWords } from "./shape.ts";

const n = countsIn("pt-BR");

export const words = {
  translated: { from: "Traduzido do inglês", original: "Mostrar original", again: "Mostrar tradução" },
  gameReport: {
    title: "Denunciar este jogo",
    signedOut: "Entre para denunciar um jogo.",
    own: "Você não pode denunciar seu próprio jogo.",
    limited: "Você enviou denúncias demais. Tente de novo mais tarde.",
    failed: "Não conseguimos carregar sua denúncia. Tente de novo.",
    saved: "Você denunciou este jogo.",
    change: "Salvar alterações",
    withdraw: "Retirar minha denúncia",
    kept: "Não conseguimos retirar sua denúncia. Tente de novo.",
    note: "Conte mais (não é obrigatório)",
    thanks: "Obrigado.",
    soon: "Vamos dar uma olhada.",
  },
  help: (maker: string) => `Pedir ajuda a ${maker}`,
  bell: (game: string) => `Receber novidades de ${game}`,
  unreposted: "Repost retirado",
  comesOut: (date: string, time: string) => `Sai em ${date}, ${time}`,
  today: (time: string, hours: number, minutes: number) =>
    `Sai hoje às ${time} · em ` +
    [
      hours && n(hours, { one: "# hora", other: "# horas" }),
      (minutes || !hours) && n(minutes, { one: "# minuto", other: "# minutos" }),
    ]
      .filter(Boolean)
      .join(" e "),
  also: "Também",
  needsPad: "Você precisa de um controle para jogar aqui.",
  under: (size: string) => `Menos de ${size}`,
  updated: (when: string) => `Atualizado ${when}`,
  ago: agoIn("pt-BR", "agora mesmo"),
  comes: "Sai em",
  played: "pessoas jogaram",
  noDownload: "Sem download",
  own: { title: "Este jogo é seu", line: "Você vê o que os jogadores veem.", edit: "Editar no estúdio" },
  retired: "Aposentada",
  few: "Menos de 10 têm",
  outNow: "Já saiu! Estava na sua lista de desejos.",
  report: {
    review: "Denunciar esta avaliação",
    answer: "Denunciar esta resposta",
    talk: "Denunciar esta conversa",
    reply: "Denunciar esta resposta",
    change: "Salvar alterações",
    withdraw: "Retirar minha denúncia",
    reasons: {
      not_for_kids: "Não é adequado para crianças",
      hateful: "É ofensivo ou de ódio",
      scam: "É golpe ou pede senhas",
      private_info: "Mostra dados pessoais de alguém",
    },
  },
} satisfies GamePageWords;
