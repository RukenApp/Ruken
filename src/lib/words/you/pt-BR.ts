import { countsIn } from "../counts.ts";
import type { YouWords } from "./shape.ts";

const n = countsIn("pt-BR");

export const words = {
  title: "Você",
  private: "Só você vê isto.",
  keep: "Continue jogando",
  wishlistNews: "Vamos avisar na sua caixa de entrada no dia em que cada um sair.",
  library: "Biblioteca de jogos",
  tabName: "Biblioteca",
  owned: "O que é seu",
  mine: "Meus jogos",
  find: "Encontrar jogos",
  games: (count: number) => (!count ? "Nenhum ainda" : n(count, { one: "# jogo", other: "# jogos" })),
  tabs: { played: "Jogados", wishlist: "Lista de desejos", playtests: "Testes" },
  lists: { saved: "Salvos", liked: "Curtidos", reposts: "Reposts", sent: "Enviados" },
  empty: {
    played: ["Nenhum jogo jogado ainda", "Os jogos que você joga aparecem aqui."],
    wishlist: ["Nada na sua lista de desejos ainda", "Toque em Lista de desejos em um jogo que ainda não saiu."],
    playtests: ["Nenhum teste ainda", "Quando um autor convida você para testar um jogo, ele aparece aqui."],
    owned: ["Nada comprado ainda", "Os extras que você compra em um jogo aparecem aqui."],
    saved: ["Nada salvo ainda", "Os jogos que você salva aparecem aqui."],
    liked: ["Nada curtido ainda", "Os jogos que você curte aparecem aqui."],
    reposts: ["Nenhum repost ainda", "Os reposts aparecem aqui."],
    sent: ["Nada enviado ainda", "Os jogos que você manda para amigos aparecem aqui."],
  },
  friends: (count: number) => n(count, { one: "Enviado para # amigo", other: "Enviado para # amigos" }),
  gone: "Não está mais no Ruken · Seu progresso salvo continua guardado",
  today: "Hoje",
  yesterday: "Ontem",
  daysAgo: (days: number) => n(days, { one: "Há # dia", other: "Há # dias" }),
  weeksAgo: (weeks: number) =>
    weeks === 1 ? "Semana passada" : n(weeks, { one: "Há # semana", other: "Há # semanas" }),
  inMonth: (month: string) => `Em ${month}`,
  failed: "Não salvou.",
  undoFailed: "Não deu para desfazer.",
  duration: (seconds: number) => {
    const hours = Math.floor(seconds / 3600),
      minutes = Math.floor(seconds / 60);
    if (hours) return n(hours, { one: "# hora", other: "# horas" });
    return minutes === 0 ? "Menos de um minuto" : n(minutes, { one: "# minuto", other: "# minutos" });
  },
  played: (time: string) => `Tempo de jogo: ${time}`,
  out: (day: string, month: string, time: string) => `Sai em ${day} de ${month}, ${time}`,
  now: "Já saiu",
  invited: "Você recebeu um convite para testar",
  asked: "Você pediu para testar",
  remove: "Na sua lista de desejos. Tirar",
  play: (game: string) => `Jogar ${game}`,
  history: (time: string, day: string) => `${time} · ${day}`,
  about: "Seu feed aprende com o que você vê e joga e com os botões em que toca.",
  parent:
    "Você vê os mesmos jogos que todo mundo. Quando um responsável disser sim, seu feed aprende do que você gosta.",
  on: "Desligue para ver os mesmos jogos que todo mundo.",
  off: "Está desligado. Você vê os mesmos jogos que todo mundo.",
  more: "Mais de",
  less: "Menos de",
  nothing: "Nada ainda",
  watch: "Veja alguns clipes e ele aprende.",
  fresh: "Zerar meu feed",
  starting: "Zerando",
  started: "Feed zerado",
  again: "Seu feed começa de novo, como no primeiro dia.",
  removeChip: (name: string) => `Tirar: ${name}`,
} satisfies YouWords;
