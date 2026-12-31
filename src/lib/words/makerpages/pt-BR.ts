import { countsIn } from "../counts.ts";
import type { MakerPagesWordsShape } from "./shape.ts";

const n = countsIn("pt-BR");
const obvious = "recusa só os casos óbvios, como um jogo que não abre ou que tem anúncios.";
const restPlayed = "Uma pessoa joga todo o resto";
const asks = "É divertido? Funciona? É o jogo que aparece na página dele?";

const sent = {
  title: "O autor envia o jogo",
  detail: "Com clipes de alguém jogando e respostas sobre o que tem nele.",
};
const decided = [
  { title: "O jogo sai ou é devolvido", detail: "Se for devolvido, o autor recebe uma nota que diz por quê." },
  {
    title: "Cada mudança também é analisada",
    detail: "Os jogadores continuam na versão antiga enquanto o autor espera.",
  },
] as const;

const extrasToday = "Os extras ainda não abriram.";
const paysToday = "Ninguém paga ainda: o Ruken é grátis até o lançamento.";
const feesFirst = "Antes, saem os impostos e as taxas de pagamento.";
const ownGames = "Os jogos do próprio Ruken não tiram nada do fundo dos autores.";

export const words = {
  looks: {
    person: "Uma pessoa joga cada jogo que entra. Nenhum jogo sai sem isso.",
    ai: `Nossa IA olha primeiro e ${obvious} ${restPlayed}.`,
  },
  /** Stands in for a game's name in the notes makers get. */
  yourGame: "Seu jogo",
  choose: {
    title: "Como escolhemos - Ruken",
    description: "Como um jogo entra no Ruken e por que alguns são devolvidos.",
    headline: "Nada entra até uma pessoa jogar.",
    intro: "O Ruken é exigente. Nem todo jogo entra, e estar aqui quer dizer alguma coisa.",
    see: "Ver os jogos",
    send: "Enviar seu jogo",
    path: "O que acontece com um jogo",
    steps: {
      person: [sent, { title: "Uma pessoa joga", detail: `Nenhum jogo entra sem isso. ${asks}` }, ...decided],
      ai: [
        sent,
        { title: "Nossa IA olha primeiro", detail: `Ela ${obvious}` },
        { title: restPlayed, detail: asks },
        ...decided,
      ],
    },
    getsIn: "O que faz um jogo entrar",
    reasons: [
      "É divertido. Deu vontade de jogar de novo.",
      "Ele abre e continua funcionando.",
      "É um jogo, e é o mesmo que você viu na página dele.",
      "Funciona com controle.",
      "O nome, os textos e as imagens são dele mesmo.",
      "A idade indicada está certa.",
      "Não tem pornografia, jogos de azar nem anúncios.",
    ],
    sentBack: "O que faz um jogo ser devolvido",
    notes: "Estas são as notas que os autores recebem, palavra por palavra.",
    notYet: "Quando ainda não é bom o bastante",
    example: "Nada acontece no primeiro minuto, então comece pelo primeiro pulo.",
    exampleNote: "A parte sublinhada é um exemplo. Quem escreve é a pessoa que jogou.",
    again: "Ser devolvido não é o fim",
    fix: "A nota diz o que corrigir. Corrija e envie de novo.",
    tools: "Não importa como foi feito",
    anyTools:
      "Os autores podem usar as ferramentas que quiserem, IA também. Julgamos o jogo, não como ele foi feito. E ninguém pode pagar para um jogo subir no feed.",
    close: "Veja o que entrou.",
  },
  makers: {
    title: "Para autores - Ruken",
    description: "Coloque seu jogo no Ruken. Uma pessoa joga cada jogo antes de ele sair.",
    headline: "Seu jogo, ao lado de jogos bons.",
    intro: "O Ruken é exigente. Uma pessoa joga cada jogo antes de ele sair, então o seu fica ao lado de jogos bons.",
    send: "Enviar seu jogo",
    guide: "Ler o guia do autor",
    decides: "Uma pessoa decide o que entra.",
    note: "Se algo precisar de correção, você recebe uma nota que diz o quê.",
    noteTitle: "Uma nota que os autores recebem",
    choose: "Como escolhemos",
    tools: "Feito com IA? Pode entrar. Porcaria? Aqui não.",
    anyTools:
      "Use as ferramentas que quiser. Julgamos o jogo, não como ele foi feito. Se roda em um navegador, você pode enviar.",
    engines: ["Three.js", "PixiJS", "Godot", "Unity", "Unreal", "GameMaker", "Bevy"],
    yours: "O jogo continua sendo seu.",
    keep: "Sem exclusividade. Mantenha-o no itch.io ou onde mais quiser. Você pode tirá-lo do Ruken quando quiser.",
    find: "Os jogadores encontram seu jogo.",
    feed: "Os jogos novos ficam perto do topo para serem vistos. Os bons sobem porque as pessoas jogam. Ninguém pode pagar para um jogo subir no feed.",
    computer: "O feed do Ruken em um computador: o clipe de Floor Fifty ocupa a tela, com o nome e um botão Jogar",
    phone: "O feed do Ruken em um celular: o clipe vertical de Floor Fifty, com o nome e um botão Jogar",
    pictures:
      "O feed, em um computador e em um celular. Seu clipe ocupa a tela, e Jogar está logo ali. Qualquer pessoa pode assistir sem entrar.",
    paid: "Duas formas de receber.",
    ways: [
      `Fique com 70% de cada extra que você vender. ${extrasToday}`,
      `Metade de cada assinatura vai para os autores, dividida pelo tempo que as pessoas jogam. ${paysToday}`,
    ],
    fees: `${feesFirst} ${ownGames}`,
    fan: "Traga um fã e, nos primeiros 12 meses dele, metade da parte dos autores que vem dele é sua, seja qual for o jogo que ele jogar.",
    seePaid: "Ver como os autores recebem",
    how: "Como enviar um jogo",
    join: { title: "Entre no Ruken", detail: "Com seu número de celular ou e-mail. É grátis." },
    add: {
      title: "Adicione seu jogo",
      detail:
        "Abra o Estúdio e adicione os arquivos do jogo: um .zip do seu computador ou seu projeto no GitHub. Adicione clipes de alguém jogando.",
    },
    try: { title: "Experimente e envie", detail: "Primeiro, jogue você no Ruken. Depois, aperte Enviar para análise." },
    /** The sentence from `looks` comes before this one. */
    wait: { title: "Espere a resposta", detail: "O Estúdio mostra o próximo dia de decisão." },
    out: {
      title: "Os jogadores encontram",
      detail: "Seu clipe vai para o feed, e seu jogo ganha um link próprio para compartilhar.",
    },
    close: "Fez um jogo?",
  },
  /** The amounts beside each example are worked out in features/pages/makerpages/money.ts. */
  paid: {
    title: "Como os autores recebem - Ruken",
    description: "Como e quando os autores recebem no Ruken, com exemplos.",
    headline: "O pagamento dos autores, às claras.",
    intro: `${paysToday} A partir do lançamento, você fica com 70% de cada extra que vender, e metade de cada assinatura vai para os autores, dividida pelo tempo que as pessoas jogam. ${feesFirst}`,
    extra: {
      title: "Quando alguém compra um extra",
      line: "Você recebe 70% do que sobra depois dos impostos e das taxas de pagamento.",
      today: extrasToday,
      example: "Um exemplo: sobram US$ 10 depois dos impostos e das taxas de pagamento",
      parts: ["Você, que é autor ou autora", "Ruken"],
    },
    membership: {
      title: "Quando alguém paga uma assinatura",
      line: "Metade vai para o fundo dos autores. A outra metade mantém o Ruken.",
      today: "As assinaturas começam no lançamento.",
      example: "Um exemplo: US$ 10 de assinaturas, depois dos impostos e das taxas de pagamento",
      parts: ["O fundo dos autores", "Ruken"],
    },
    member: {
      title: "Para onde vai a parte de um membro",
      line: "Para os jogos que ele jogou naquele mês, pelo tempo que passou em cada um.",
      example: "Um exemplo: US$ 5 no fundo vindos de um membro que jogou por 10 horas",
      games: ["Jogo A", "Jogo B", "Jogo C"],
      played: (game: string, hours: number) =>
        `${game}, ${n(hours, { one: "# hora jogada", other: "# horas jogadas" })}`,
      own: ownGames,
    },
    when: {
      title: "Quando você recebe",
      line: "A partir do lançamento, todo mês.",
      days: [
        { day: "O mês termina", detail: "Somamos o que seus jogos ganharam." },
        { day: "Dia 10", detail: "Seu extrato fica definitivo." },
        { day: "Dia 15", detail: "Você recebe, quando tiver US$ 25 a receber." },
      ],
    },
    asked: "Perguntas",
    questions: [
      {
        ask: "Já tem dinheiro no fundo?",
        answer: `Não. ${paysToday} É assim que vai funcionar a partir do lançamento.`,
      },
      {
        ask: "Os jogos do próprio Ruken ficam com uma parte?",
        answer: `Não. ${ownGames} Os outros autores dividem tudo.`,
      },
      {
        ask: "Os jogadores podem ter reembolso de extras?",
        answer: "Não. Extras não têm reembolso, então precisam funcionar como você diz.",
      },
      { ask: "Posso pagar para aparecer mais?", answer: "Não. Ninguém pode pagar para um jogo subir no feed." },
    ],
    close: "Está tudo escrito.",
    closeLine: "Como os autores recebem está escrito para qualquer pessoa ler. Sem fórmula secreta.",
    agreement: "Ler o acordo do autor",
  },
} satisfies MakerPagesWordsShape;
