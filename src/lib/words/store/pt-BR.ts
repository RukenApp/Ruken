import { countsIn } from "../counts.ts";
import type { StoreWords } from "./shape.ts";

const n = countsIn("pt-BR");
const retry = "Tentar de novo";
const connection = "Confira o Wi-Fi ou os dados móveis e tente de novo.";
const failed = "Não deu certo. " + connection;
const unsure = "Não conseguimos saber se deu certo. " + connection;
const back = "Voltar à loja";
const keeps = "Tudo o que você comprou continua seu.";

export const words = {
  title: "Loja",
  pass: "Passe de temporada",
  extra: "Extra",
  tile: {
    from: (maker: string) => `Extras de ${maker}`,
    all: (count: number) => n(count, { one: "# extra", other: "Todos os # extras" }),
    none: "Nenhum extra ainda",
    noneLine: (maker: string) => `${maker} ainda não adicionou nenhum.`,
  },
  buy: (price: string) => `Comprar · ${price}`,
  buyPass: (name: string, price: string) => `Comprar ${name} · ${price}`,
  owned: "Você já tem",
  until: (day: string) => `Até ${day}`,
  over: "Esta temporada acabou. Quem comprou fica com todos os níveis.",
  page: {
    more: "Mais extras",
    once: "Pague uma vez. Nunca renova, e é seu para sempre.",
    noRefunds: "Extras não têm reembolso, então confira antes de comprar.",
    failed: "A loja não carregou",
    failedLine: connection,
    retry,
  },
  paused: "As compras estão pausadas por um tempo.",
  card: {
    opened: (game: string) => `${game} abriu isto.`,
    noRefund: "Esta compra não tem reembolso.",
    back,
    unsure: "Não conseguimos saber se deu certo. Verifique de novo para concluir: você não vai pagar duas vezes.",
    check: "Verificar de novo",
    checking: "Verificando",
    askHelp: "Algo deu errado com este pagamento. Fale com a Ajuda.",
    changed: "Este extra mudou desde que você o abriu. Confira antes de pagar.",
    gone: "Isto não está mais na loja.",
    older: "Este extra mudou depois que você começou a pagar. Você paga o preço daquele momento.",
    test: "Isto é um teste. Ninguém paga.",
    signIn: (name: string) =>
      `Assim, ${name} fica guardado na sua conta. Depois de entrar, você volta direto para a compra.`,
    // Over a game, joining first.
    join: (game: string) => `Você precisa assinar o Ruken para comprar isto. Assinar fecha ${game}.`,
    stay: "Ficar no jogo",
    // Until real payments are in, a test card and a test wallet stand where Coinflow's own form will be.
    testCard: "Escolha um cartão de teste",
    works: "Um cartão que funciona",
    turnedDown: "Um cartão recusado",
    walletYes: "Dizer sim",
    walletNo: "Dizer não",
  },
  playing: {
    extras: "Extras",
    failed: "Os extras não carregaram",
    failedLine: connection,
    retry,
    keep: "Continuar jogando",
    whole: "A loja completa",
    back: "Voltar aos Extras",
  },
  note: {
    bought: (name: string) => `${name} é seu`,
    achievement: "Conquista",
    have: (percent: string) => `${percent} dos jogadores têm`,
    few: "Menos de 10 jogadores têm",
    fresh: "Nova",
    freshLine: "Jogo novo, ainda sem números",
    test: "Só um teste. Nada fica guardado.",
  },
  own: {
    count: (extras: number) => n(extras, { one: "# extra", other: "# extras" }),
    none: "Nenhum ainda",
    bought: (day: string) => `Comprado em ${day}`,
    play: "Jogar",
    gone: (game: string) => `${game}, que não está mais no Ruken`,
    everywhere: "Seu em cada celular, tablet e computador em que você entrar.",
    older: "Algumas coisas que você tem são para quando você tiver mais idade.",
  },
  membership: {
    title: "Assinatura",
    member: "Você é membro",
    cancelled: "Cancelada",
    not: "Sem assinatura",
    // Beside Membership in Settings, only while it is true.
    now: "Grátis por enquanto",
    free: "Grátis até o lançamento",
    freeLine: "Depois do lançamento, custa US$ 9,99 por mês. Nada é cobrado, a menos que você diga sim.",
    paid: (price: string) => `${price} por mês`,
    next: (day: string) => `Próximo pagamento: ${day}`,
    until: (day: string) => `Você é membro até ${day}`,
    untilLine: "Nada mais é cobrado. " + keeps,
    none: "Assine o Ruken para jogar",
    join: "Assinar o Ruken",
    again: "Assinar de novo",
    cancel: {
      go: "Cancelar assinatura",
      ask: "Cancelar sua assinatura?",
      keep: "Manter minha assinatura",
      sending: "Cancelando",
      failed,
      unsure,
      paid: (day: string) => `Você continua membro até ${day}, e nada mais é cobrado.`,
      paidLine: keeps + " Assine de novo quando quiser.",
      free: `Sua assinatura acaba agora. ${keeps} Assine de novo quando quiser.`,
    },
    refund: {
      go: "Pedir seu dinheiro de volta",
      ask: (price: string) => `Receber de volta os ${price} deste mês?`,
      line: "O dinheiro volta para a forma de pagamento que você usou, e sua assinatura acaba agora. Extras e passes de temporada continuam seus e não têm reembolso.",
      lineStays:
        "O dinheiro volta para a forma de pagamento que você usou. Outro pagamento cobre estes dias, então você continua membro. Extras e passes de temporada não têm reembolso.",
      yes: (price: string) => `Receber ${price} de volta`,
      sending: "Enviando",
      failed,
      unsure,
      back: "Voltar",
      started: "Um reembolso começou e ainda não terminou.",
      refused:
        "Não foi possível devolver seu dinheiro, então nada mudou. Tente de novo mais tarde ou fale com a Ajuda.",
      title: "Dinheiro de volta",
      done: (price: string) => `${price} está voltando para você`,
      doneLine: "Sua assinatura acabou. " + keeps,
      stays: "Outro pagamento cobre estes dias, então você ainda é membro.",
      only: "Só a assinatura tem reembolso. Extras e passes de temporada não têm.",
    },
  },
} satisfies StoreWords;
