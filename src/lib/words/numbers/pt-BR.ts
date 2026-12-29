import { countsIn } from "../counts.ts";
import type { NumbersWords } from "./shape.ts";

const n = countsIn("pt-BR");
const people = (shown: string, count: number) => n(count, { one: `${shown} pessoa`, other: `${shown} pessoas` });

/** Numbers in Studio: its cards, and the same rows as a spreadsheet. */
export const words = {
  locale: "pt-BR",
  emptyLine: (game: string) => `Quando as pessoas jogarem ${game}, você verá quantas jogaram e se elas voltaram.`,
  onLast: { "7d": (change: string) => `${change} sobre a semana passada`, "28d": (change: string) => `${change} sobre os 28 dias anteriores`, "12m": (change: string) => `${change} sobre o ano anterior` },
  ofPlayers: (percent: string) => `${percent} dos jogadores`,
  best: (day: string, shown: string, count: number) => `Seu melhor dia foi ${day}: ${people(shown, count)}.`,
  everyDay: "Ver todos os dias",
  people,
  since: (day: string) => `Começamos a contar isto em ${day}.`,
  none: "Nada para mostrar ainda.",
  feed: {
    title: "Do feed até jogar", lede: "Quantas vezes cada passo aconteceu.",
    shown: "Viram um clipe", watched: "Assistiram 3 segundos", played: "Tocaram em Jogar", stayed: "Jogaram 5 minutos",
    ofWatched: (percent: string) => `${percent} de quem assistiu`, ofPlayed: (percent: string) => `${percent} de quem tocou`,
  },
  clips: {
    title: "Seus clipes", lede: "Qual clipe faz as pessoas tocarem em Jogar.", best: "Melhor",
    upright: (place: number) => `Clipe vertical ${place}`, wide: (place: number) => `Clipe horizontal ${place}`,
    shown: (shown: string, count: number) => n(count, { one: `Exibido ${shown} vez`, other: `Exibido ${shown} vezes` }), shownFew: "Exibido menos de 10 vezes",
    tapped: (percent: string) => `${percent} tocaram em Jogar`, tappedFew: "Menos de 10 tocaram em Jogar",
  },
  alike: (game: string, percent: string) => `Jogos como ${game}: cerca de ${percent} voltam no dia seguinte.`,
  sources: { title: "De onde vieram", feed: "O feed", maker_page: "Sua página", friend: "Enviado por um amigo", search: "Busca", other: "Outro lugar" },
  devices: { title: "Onde jogaram", phone: "Celular", computer: "Computador", tablet: "Tablet" },
  places: { title: "Onde moram", other: "Outros lugares" },
  money: {
    title: "Dinheiro", pool: "Tempo de jogo dos membros", poolLine: "Sua parte do fundo dos autores",
    rule: "Os extras aparecem já sem as taxas, no dia em que foram vendidos. O tempo de jogo entra quando o extrato do mês fica definitivo. O que você paga aos criadores não é descontado aqui.",
  },
  reviews: {
    title: "Avaliações", score: "Nota atual", fresh: "Novas avaliações", all: "Todas as avaliações", few: "O jogo ganha uma nota a partir de 3 avaliações.",
    moved: { up: (was: string) => `subiu, antes era ${was}`, down: (was: string) => `caiu, antes era ${was}`, same: "igual a antes" },
  },
  share: (game: string) => `Compartilhar ${game}`,
  exact: "As vendas e as avaliações são contadas uma a uma.",
  privacy: "Nunca mostramos quem é um jogador. Os números de jogadores são arredondados para a dezena mais próxima, de 10 em 10, e um grupo com menos de 10 pessoas não tem número. Os mesmos números estão na CLI do Ruken.",
  sheet: {
    get: "Baixar uma planilha", short: "Planilha", making: "Preparando", ready: "Sua planilha está pronta.", failed: "A planilha não deu certo.", before: "Nota anterior",
    name: (game: string, period: string) => `ruken-${game}-numeros-${period}.csv`,
    columns: { part: "Parte", what: "O quê", number: "Número", unit: "Contado em" },
    since: "Início da contagem", alike: "No dia seguinte, em jogos parecidos", all: "Tudo", people: "pessoas", percent: "por cento", minutes: "minutos", times: "vezes", dollars: "dólares americanos",
    percentPlayed: "por cento que tocou em Jogar", middle: "o do meio", sold: "vendidos", stars: "estrelas", reviews: "avaliações",
  },
} satisfies NumbersWords;
