import { countsIn } from "../counts.ts";
import type { InboxWordsShape } from "./shape.ts";

const n = countsIn("pt-BR");

/** `thing` has its article: "o jogo", "a avaliação". */
const decision = (thing: string) => {
  const she = thing.startsWith("a "),
    start = thing[0]!.toUpperCase() + thing.slice(1);
  return {
    taken_down: `${start} que você denunciou foi ${she ? "tirada" : "tirado"} do ar. Obrigado.`,
    left_up: `${start} que você denunciou continua no ar, porque não quebra nossas regras. Obrigado por avisar.`,
  };
};

/** One country's help line. */
const help = (how: string, danger: string, call: string, text?: string) => ({
  line: `Você não precisa enfrentar isso sem apoio. Você pode falar agora mesmo com uma pessoa treinada, ${how}. Se você está em perigo agora, ligue para ${danger}.`,
  call: `Ligar para ${call}`,
  callTo: call.replaceAll(" ", ""),
  text: text && `Mandar SMS para ${text}`,
  textTo: text?.replaceAll(" ", ""),
});

export const words = {
  locale: "pt-BR",
  title: "Caixa de entrada",
  alerts: "Avisos",
  everything: "Tudo",
  answers: "Respostas",
  games: "Jogos",
  new: "Novos",
  earlier: "Anteriores",
  more: "Mostrar mais",
  loading: "Carregando",
  retry: "Tentar de novo",
  shown: (count: number) => n(count, { one: "# aviso na tela", other: "# avisos na tela" }),
  empty: "Nada aqui ainda",
  emptyHint: "Quando um jogo que você segue tiver novidades, ou o Ruken tiver algo a dizer, aparece aqui.",
  noAnswers: "Nenhuma resposta ainda",
  noGames: "Nenhuma notícia de jogos ainda",
  failed: "Sua caixa de entrada não carregou",
  check: "Confira o Wi-Fi ou os dados móveis e tente de novo.",
  signedOut: "Sua caixa de entrada",
  signInHint: "Entre para ver as notícias dos jogos que você segue.",
  signIn: "Entrar",
  makeAccount: "Criar uma conta",
  parentAgreed: "Seu responsável disse sim",
  learns: "Agora seu feed aprende de quais jogos você gosta.",
  parentDeclined: "Seu responsável disse não",
  same: "Você continua vendo os mesmos jogos que todo mundo. Dá para pedir de novo em Seu feed, na sua página.",
  talkReply: (name: string) => `${name} respondeu a você em uma conversa`,
  talk: (game: string, title: string) => `${game} · "${title}"`,
  helpAnswer: (maker: string) => `${maker} respondeu à sua pergunta`,
  reviewAnswer: (maker: string) => `${maker} respondeu à sua avaliação`,
  review: (game: string, stars: number) =>
    `${game} · ${n(stars, { one: "sua avaliação de # estrela", other: "sua avaliação de # estrelas" })}`,
  playtest: (game: string) => `Você pode testar ${game}`,
  accepted: (maker: string) => `${maker} disse sim.`,
  invited: (maker: string) => `${maker} convidou você.`,
  out: (game: string) => `${game} já saiu`,
  wished: "Estava na sua lista de desejos.",
  likedReview: (name: string, count: number) =>
    count === 1
      ? `${name} curtiu sua avaliação`
      : n(count, { one: "# pessoa curtiu sua avaliação", other: "# pessoas curtiram sua avaliação" }),
  likedTalk: (name: string, count: number) =>
    count === 1
      ? `${name} curtiu sua conversa`
      : n(count, { one: "# pessoa curtiu sua conversa", other: "# pessoas curtiram sua conversa" }),
  likedAnswer: (name: string, count: number) =>
    count === 1
      ? `${name} curtiu sua resposta`
      : n(count, { one: "# pessoa curtiu sua resposta", other: "# pessoas curtiram sua resposta" }),
  update: (game: string) => `${game} tem uma atualização`,
  follower: (name: string) => `${name} começou a seguir você`,
  page: (handle: string) => `ruken.io/@${handle}`,
  shared: (name: string) => `${name} mandou uma conversa para você`,
  report: "Olhamos sua denúncia",
  outcomes: {
    game: decision("o jogo"),
    review: decision("a avaliação"),
    talk: decision("a conversa"),
    answer: decision("a resposta"),
    reply: decision("a resposta"),
    help_answer: decision("a resposta"),
  },
  // What a person at Ruken sends someone who may want to hurt themselves (AI moderation spec, section 20). Staff read it before they send it.
  care: {
    title: "Uma mensagem das pessoas do Ruken",
    lines: ["Oi. Lemos o que você escreveu, e que bom que você contou. Ninguém vai punir você pelo que contou."],
    help: {
      US: help("de graça, de dia ou de noite: ligue ou mande um SMS para 988", "911", "988", "988"),
      AU: help(
        "de dia ou de noite: ligue para a Lifeline no 13 11 14 ou mande um SMS para 0477 13 11 14",
        "000",
        "13 11 14",
        "0477 13 11 14",
      ),
      NZ: help("de graça, de dia ou de noite: ligue ou mande um SMS para 1737", "111", "1737", "1737"),
      JP: help(
        "de graça: ligue para 0120-279-338, ou 0120-279-226 se estiver em Fukushima. O atendimento em japonês é de dia e de noite. Para pedir português, aperte 2 entre as 10h da manhã e as 10h da noite",
        "119",
        "0120-279-338",
      ),
    },
    canada:
      "Se você é jovem, também pode ligar para o Kids Help Phone no 1-800-668-6868 ou mandar CONNECT por SMS para 686868.",
    more: [
      "Se puder, conte ao seu pai, à sua mãe ou a outro adulto em quem você confia.",
      "Esta mensagem vem das pessoas que trabalham no Ruken. Não conseguimos ler uma resposta aqui, então ligue ou mande um SMS para um dos números acima.",
    ],
    /** The last of those where the line takes calls alone. */
    callOnly:
      "Esta mensagem vem das pessoas que trabalham no Ruken. Não conseguimos ler uma resposta aqui, então ligue para o número acima.",
  },
  refund: (price: string) => `${price} está voltando para você`,
  refundLine: "O dinheiro volta para a forma de pagamento que você usou.",
  told: {
    page_report_left_up: "Olhamos uma página que você denunciou",
    page_report_taken_down: "Olhamos uma página que você denunciou",
    page_taken_down: "O Ruken tirou sua página do ar",
    page_back: "Sua página voltou ao ar",
    picture_refused: "Não pudemos usar sua nova imagem",
    picture_back: "Sua nova imagem está no ar",
    link_refused: "Não pudemos usar um dos seus links",
    link_back: "Seu link está no ar",
    post_hidden: "Escondemos algo seu até uma pessoa olhar",
    post_back: "Voltou ao ar",
    message_taken_down: "Tiramos do ar algo que você escreveu",
    strike: "Você recebeu uma advertência",
    hold: "Sua conta foi pausada",
    hold_lifted: "Sua conta está ativa de novo",
    appeal_changed: "Olhamos de novo e mudamos nossa decisão",
    appeal_kept: "Olhamos de novo",
  },
  toldBanner: { picture_refused: "Não pudemos usar seu novo banner", picture_back: "Seu novo banner está no ar" },
  toldOther: "Há notícias do Ruken",
  toldMore: {
    page_report_left_up: "Ela não quebra nossas regras. Obrigado por avisar.",
    page_report_taken_down: "Ela foi tirada do ar. Obrigado.",
    appeal_kept: "Nossa decisão continua a mesma.",
    picture_refused: "Você pode escolher outra imagem.",
  },
  pickAgain: "Você pode usar essa imagem. Escolha-a de novo.",
  why: (reason: string) => `Motivo: ${reason}`,
  whys: {
    sexual: "conteúdo sexual.",
    hateful: "conteúdo ofensivo ou de ódio.",
    copied: "cópia de outra pessoa.",
    scam: "golpe ou link perigoso.",
    spam: "spam.",
    harassment: "perseguição a alguém.",
    child_safety: "algo que não permitimos.",
    fraud: "fraude.",
    threats: "ameaças.",
    not_for_kids: "não é adequado para crianças.",
    private_info: "dados pessoais de alguém.",
    other: "algo que não permitimos.",
  },
  pings: {
    title: "Seus avisos",
    hint: "Tudo aparece na sua caixa de entrada. Escolha o que acende o sininho.",
    answers: "Respostas para você",
    answersHint: "Às suas avaliações, conversas e perguntas",
    playtests: "Convites para testar",
    playtestsHint: "Quando um autor deixa você entrar",
    wishlist: "Lançamentos da sua lista de desejos",
    updates: "Atualizações dos jogos que você segue",
    updatesHint: "Versões novas e notícias",
    likes: "Curtidas e novos seguidores",
    followers: "Novos seguidores",
    failed: "Não salvou. Tente de novo.",
  },
} satisfies InboxWordsShape;
