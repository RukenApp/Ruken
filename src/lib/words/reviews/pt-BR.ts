import { countsIn } from "../counts.ts";
import type { ReviewWords } from "./shape.ts";

const n = countsIn("pt-BR");

export const words = {
  changeShort: "Mudar",
  beKind: "Seja gentil. Outras pessoas vão ler isto.",
  saveFailed: "Não salvou.",
  checkConnection: "Confira o Wi-Fi ou os dados móveis e tente de novo.",
  title: "Avaliações",
  mine: "Sua avaliação",
  write: "Escrever uma avaliação",
  change: "Mudar sua avaliação",
  save: "Salvar alterações",
  remove: "Excluir minha avaliação",
  pick: "Escolha uma estrela",
  missing: "Primeiro, escolha quantas estrelas.",
  stars: ["não é para mim", "é ok", "bom", "muito bom", "adorei"],
  friend: "Você recomendaria a um amigo?",
  yes: "Sim",
  no: "Não",
  helpful: "Ajudou?",
  posted: "Sua avaliação está no ar",
  saved: "Salvo",
  deleted: "Sua avaliação foi excluída",
  failed: "Não foi enviado.",
  how: "Quantas estrelas?",
  post: "Publicar minha avaliação",
  thought: "O que você achou?",
  placeholder: "Do que você gostou? O que poderia ser melhor?",
  maker: "Autor",
  makerNote: "Você não pode escrever uma avaliação do seu próprio jogo.",
  count: (count: number) => n(count, { one: "# avaliação", other: "# avaliações" }),
  allCount: (count: number) =>
    count === 1 ? "Todas as avaliações" : `Todas as ${n(count, { one: "# avaliação", other: "# avaliações" })}`,
  time: (s: number) =>
    s < 3600
      ? n(Math.floor(s / 60), { one: "# minuto", other: "# minutos" })
      : n(Math.floor(s / 3600), { one: "# hora", other: "# horas" }),
  played: (time: string) => `Jogou por ${time}`,
  show: (time: string) => `Mostrar que joguei por ${time}`,
  picked: (stars: string, description: string) => `${stars}: ${description}`,
  takenDown: "O Ruken tirou isto do ar.",
  none: "Nenhuma avaliação ainda",
  loadFailed: "As avaliações não carregaram",
  all: "Todas as avaliações",
  more: "Mostrar mais avaliações",
  noScore: "Ainda sem nota",
  threshold: "A nota aparece depois de 3 avaliações.",
  fresh: "Novo",
  loved: "Os jogadores adoram",
  fromPlaytest: "Jogou no teste",
  changed: "alterada",
  keepPlaying: "Continuar jogando",
  sort: { helpful: "Mais úteis", newest: "Mais recentes", lowest: "Notas mais baixas", playtest: "De testadores" },
  wait: (minutes: number) =>
    `Você pode escrever uma avaliação depois de jogar 15 minutos. ${n(minutes, { one: "Falta # minuto.", other: "Faltam # minutos." })}`,
  recommend: (percent: number) => `${percent}% recomendariam a um amigo`,
} satisfies ReviewWords;
