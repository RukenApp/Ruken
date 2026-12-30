import { countsIn } from "../counts.ts";
import type { MoneyWords } from "./shape.ts";

const n = countsIn("pt-BR");
/** A month or a word at the start of a line: months have a small letter in Portuguese. */
const start = (word: string) => word.charAt(0).toUpperCase() + word.slice(1);
const connection = "Confira o Wi-Fi ou os dados móveis e tente de novo.";
const didntSend = "Não foi enviado. " + connection;
const didntSave = "Não salvou. " + connection;
const retry = "Tentar de novo";
const oldStay = "Até todo mundo dizer sim, as partes antigas continuam valendo.";
const teamMember = "Um membro da equipe";
const showsHere = "Quando membros compram seus extras ou jogam seus jogos, o dinheiro aparece aqui.";
// The same words as How makers are paid, in ../makerpages. True while nobody pays.
const nobodyPays = "Ninguém paga ainda: o Ruken é grátis até o lançamento.";
const isItYours = "Esta carteira é sua?";
const taxFirst = "Precisamos dele antes de pagar você.";
const paydayLate = "O dia de pagamento está atrasado. Seu dinheiro está seguro, e vamos avisar quando for enviado.";
const fans = (count: number) => n(count, { one: "# fã", other: "# fãs" });
const players = (count: number) => n(count, { one: "# jogador", other: "# jogadores" });

export const words = {
  locale: "pt-BR",
  /** What every amount is in, as Intl calls it. The same in every language. */
  currency: "USD",
  title: "Dinheiro",
  back: "Voltar a Dinheiro",
  studio: "Voltar ao Estúdio",
  studioName: "Estúdio",
  connection,
  retry,
  failed: "Seu dinheiro não carregou",
  loading: "Carregando",
  limited: "Você fez isso muitas vezes. Espere um pouco e tente de novo.",
  missing: "Isto não está aqui.",
  page: {
    line: (least: string) =>
      `Os extratos ficam definitivos a partir do dia 10. Pagamos a partir do dia 15, quando você tiver ${least} a receber. Só você, quem tem uma parte e as pessoas do Ruken que precisam disso veem esta página.`,
    young:
      "Os extratos ficam definitivos a partir do dia 10. Só você, quem tem uma parte e as pessoas do Ruken que precisam disso veem esta página.",
    off: (least: string) =>
      `${nobodyPays} Depois do lançamento, os extratos ficam definitivos a partir do dia 10, e pagamos a partir do dia 15, quando você tiver ${least} a receber. Só você, quem tem uma parte e as pessoas do Ruken que precisam disso veem esta página.`,
    none: "Nenhum dinheiro ainda",
    noneLine: showsHere,
    noneBank: "Adicione um banco agora, para já ficar pronto.",
    paused: "O dia de pagamento está em pausa. Seu dinheiro está seguro.",
    late: (month: string) =>
      `O extrato de ${month} está atrasado. Seu dinheiro está seguro, e vamos avisar quando ele for definitivo.`,
    overdue: paydayLate,
    missing: (count: number) =>
      n(count, {
        one: "# dos seus extratos não está aqui. Há algo errado com ele, e estamos investigando.",
        other: "# dos seus extratos não estão aqui. Há algo errado com eles, e estamos investigando.",
      }),
    moved: (day: string) => `Os bancos não abrem no dia 15, então pagamos a partir de ${day}.`,
    coming: (day: string) => `Chega a partir de ${day}`,
    paid: (day: string) => `Pago em ${day}`,
    waiting: "Aguardando",
    sent: "A caminho",
    soFar: (month: string) => `${start(month)} até agora`,
    final: (day: string) => `Definitivo a partir de ${day}`,
    poolLater: "O fundo dos autores entra a partir do dia 10.",
    poolLate: "O fundo dos autores entra quando o extrato do mês fica definitivo.",
    year: (studio: string) => `${studio} este ano`,
    upTo: (month: string) => `Até ${month}`,
    open: (studio: string) => `Qualquer pessoa pode ver como o dinheiro de ${studio} é dividido, mas nunca quanto é.`,
    openGo: "Ver essa página",
    openFriends: (studio: string) =>
      `Por enquanto, só os amigos de ${studio} podem ver como o dinheiro é dividido, mas nunca quanto é.`,
  },
  /** One card on top, and only the person themselves and staff ever see it. The keys are what `payState()` answers. */
  pay: {
    off: {
      title: "Nenhum dinheiro ainda",
      line: "A partir do lançamento, você ganha quando membros compram seus extras ou jogam seus jogos.",
    },
    suspended: {
      title: "Seu dinheiro está aguardando",
      line: "Não pagamos enquanto sua conta está pausada. Seu dinheiro está seguro.",
    },
    "in-flight": {
      title: "Estamos perguntando à Coinflow sobre seu último pagamento.",
      line: "Ainda não sabemos se deu certo. O resto do seu dinheiro fica guardado até sabermos.",
    },
    owes: {
      title: "Nada para pagar a você ainda",
      line: (amount: string) =>
        `Vamos descontar ${amount} do que você ganhar a seguir. Você não precisa nos mandar nada.`,
    },
    nothing: { title: "Nenhum dinheiro ainda", line: showsHere },
    "under-18": { title: "Seu dinheiro está seguro.", line: "Ainda não podemos pagar pessoas com menos de 18 anos." },
    "no-way": {
      title: "Você ainda não adicionou um banco",
      line: "Sua parte fica guardada até você adicionar um banco ou uma carteira USDC.",
      go: "Adicionar um banco",
    },
    "bank-no": {
      bank: (day: string) => `Seu banco recusou o pagamento de ${day}.`,
      bankLine: (amount: string) =>
        `Seu dinheiro (${amount}) está seguro conosco. Confira seu banco. Quando estiver corrigido, enviamos no próximo dia de pagamento em que você puder receber.`,
      wallet: (day: string) => `O pagamento de ${day} não chegou à sua carteira.`,
      walletLine: (amount: string) =>
        `Seu dinheiro (${amount}) está seguro conosco. Confira o endereço da sua carteira. Quando estiver corrigido, enviamos no próximo dia de pagamento em que você puder receber.`,
      go: "Corrigir",
    },
    confirm: {
      title: isItYours,
      line: "Você mudou para onde seu dinheiro vai, então confirmamos com você antes. Seu dinheiro fica guardado até você dizer sim.",
      go: "Dar uma olhada",
      firstLine:
        "Você adicionou uma carteira, então confirmamos com você antes. Seu dinheiro fica guardado até você dizer sim.",
    },
    checking: {
      title: "A Coinflow está verificando",
      line: "A Coinflow verifica quem você é antes do primeiro pagamento. Enquanto isso, seu dinheiro fica guardado, em segurança.",
    },
    "check-no": {
      title: "A Coinflow não conseguiu verificar quem você é",
      line: "Abra o formulário da Coinflow e tente de novo. Enquanto isso, seu dinheiro fica guardado, em segurança.",
      go: retry,
      first: "Só mais uma coisa: a Coinflow verifica quem você é",
      firstLine:
        "Isso precisa ser feito antes do seu primeiro pagamento. Enquanto isso, seu dinheiro fica guardado, em segurança.",
      firstGo: "Abrir o formulário",
      unasked: {
        title: "Ainda não conseguimos falar com a Coinflow",
        line: "Por isso, ainda não sabemos como foi sua verificação. Enquanto isso, seu dinheiro fica guardado, em segurança.",
        go: retry,
      },
    },
    tax: {
      title: "Só mais uma coisa: o formulário fiscal",
      line: taxFirst,
      go: "Preencher",
      fix: "Seu formulário fiscal precisa de correção",
      fixLine: "Algo nele não está certo. Seu dinheiro fica guardado até a correção.",
      fixGo: "Corrigir",
    },
    "next-time": {
      title: (next: string) => `Você recebe a partir de ${next}`,
      small: (next: string) => `Seu próximo dia de pagamento é ${next}`,
      unsure: "Seu dinheiro está aguardando",
      line: (day: string) =>
        `Seu banco ou sua carteira chegou tarde demais para o pagamento de ${day}. Seu dinheiro está seguro.`,
    },
    small: {
      title: (least: string) => `Você recebe quando tiver ${least}`,
      line: (amount: string) => `Você tem ${amount} a receber até agora. O dinheiro fica guardado aqui até lá.`,
    },
    "pay-no": {
      title: "A Coinflow recusou seu pagamento duas vezes",
      line: "Seu dinheiro está seguro conosco. Alguém do Ruken pergunta o motivo à Coinflow, e tentamos de novo no próximo dia de pagamento.",
    },
    ready: { title: (day: string) => `Chega a partir de ${day}`, line: "Você não precisa fazer nada." },
  },
  /** All that others in a split are told about someone. Why, when it isn't a missing bank or wallet, is nobody else's to know. */
  others: {
    noWay: (name: string) => `espera até ${name} adicionar um banco ou uma carteira`,
    waits: (name: string) => `a parte de ${name} está aguardando`,
  },
  held: {
    title: (amount: string) => `${amount} em espera enquanto olhamos`,
    why: (reason: string) => `Motivo: ${reason}`,
    reasons: {
      plays: "Estamos conferindo as partidas deste mês.",
      studio: "Estamos conferindo algo sobre este estúdio.",
      check: "Conferimos alguns pagamentos à mão. Este é um deles.",
    },
    line: "Se estiver tudo certo, o dinheiro volta para o que você tem a receber. Se as partidas eram falsas, ele volta para o fundo dos autores.",
    creator:
      "Este é um pagamento de criador. Se as partidas eram reais, o dinheiro volta para o que você tem a receber.",
    creatorFake: (amount: string) => `Olhamos, e as partidas não eram reais. Você não ganha ${amount} por elas.`,
    paid: (amount: string) => `Olhamos, e está tudo certo. Devolvemos ${amount} ao que você tem a receber.`,
    fake: (amount: string) => `Olhamos, e as partidas não eram reais. Devolvemos ${amount} ao fundo dos autores.`,
  },
  earned: {
    title: "O que você ganhou",
    back: "Voltar a O que você ganhou",
    home: "Voltar ao Estúdio do criador",
    homeName: "Estúdio do criador",
    total: "Quanto você ganhou",
    line: "Os autores que ligam um fundo dos criadores pagam a você quando seus clipes de fã e suas transmissões trazem jogadores para eles.",
    year: "Pago este ano",
    payments: (count: number) => n(count, { one: "# pagamento", other: "# pagamentos" }),
    all: "Por tudo o que você faz no Ruken",
    atLeast: (count: number) => n(count, { one: "# ou mais jogadores", other: "# ou mais jogadores" }),
    from: (month: string) => `De onde veio o dinheiro de ${month}`,
    clips: "clipes de fã",
    streams: "transmissões",
    brought: (count: string) => `trouxeram ${count}`,
    "players-back": (count: string) => `Dinheiro devolvido a ${count}`,
    "players-again": (count: string) => `Pagamentos de ${count} que acabaram voltando`,
    waits: (amount: string) => `${amount} em espera, porque novos jogadores ainda podem pedir o dinheiro de volta.`,
    held: "Dinheiro em espera",
    studio: "Estúdio",
  },
  statements: {
    title: "Extratos",
    none: "Nenhum extrato ainda",
    older: "Meses anteriores",
    open: "Abrir",
    openOne: (month: string) => `Abrir ${month}`,
    openOf: (month: string, studio: string) => `Abrir ${month} de ${studio}`,
    final: (month: string) => `${start(month)} · definitivo`,
    paid: (month: string, day: string) => `${start(month)} · pago em ${day}`,
    waits: (month: string) => `${start(month)} · sua parte está aguardando`,
    part: (month: string) => `${start(month)} · um pedaço da sua parte está aguardando`,
    fake: (month: string) => `${start(month)} · o dinheiro voltou para o fundo dos autores`,
  },
  statement: {
    /** The browser's title for one. */
    tab: (month: string, studio: string) => `${start(month)} · ${studio}`,
    final: (day: string) => `Definitivo em ${day}.`,
    coming: (day: string) => `Chega a partir de ${day}.`,
    paid: (day: string) => `Pago em ${day}.`,
    overdue: paydayLate,
    made: (studio: string) => `O que ${studio} ganhou`,
    total: (studio: string) => `Dinheiro de ${studio}`,
    shared: "Dividido",
    /** The keys are the first part of a line's key. */
    lines: {
      sales: (count: number) => `Extras vendidos · ${n(count, { one: "# venda", other: "# vendas" })}`,
      fees: "Impostos e taxas de pagamento",
      ruken: (percent: string) => `O Ruken fica com ${percent}`,
      pool: (hours: number) =>
        `Fundo dos autores · de membros que jogaram ${n(hours, { one: "# hora", other: "# horas" })}`,
      fans: (count: number) => `Traga um fã · ${fans(count)}`,
      "fan-back": "Um fã recebeu o dinheiro de volta",
      dispute: "Estornado por uma empresa de cartão",
      "dispute-back": "Devolvido por uma empresa de cartão",
      fix: (month: string) => `Correção do extrato de ${month}`,
      creators: (part: string, made: string) =>
        `Fundo dos criadores · até ${part} do que seus jogos ganharam (${made})`,
      "creators-back": "Ajuste do fundo dos criadores",
    },
    /** What a line says when it's opened. A fix says the reason staff wrote. */
    more: {
      fees: "O que custa receber cada pagamento e os impostos que há nele.",
      ruken: "Isto é calculado depois dos impostos e das taxas de pagamento.",
      pool: "A parte de cada membro vai para os jogos que ele jogou, pelas horas dele. O dinheiro dos membros que não jogaram nada é dividido pelas horas de todo mundo.",
      fans: "Metade do que cada fã que você trouxe acrescenta ao fundo dos autores.",
      creators: "A parte de cada jogo vai para os criadores que trouxeram jogadores para esse jogo.",
      "creators-back": "Uma mudança no pagamento dos criadores de um mês anterior.",
      "fan-back": "Sua parte desse pagamento também volta.",
      dispute: "Quem pagou pediu o dinheiro de volta ao banco e conseguiu. Sua parte também volta.",
      "dispute-back": "O banco mudou a resposta, então sua parte é sua de novo.",
    },
    person: (name: string, percent: string) => `${name} · ${percent}`,
    you: (name: string) => `Você (${name})`,
    left: "Alguém que saiu",
    waits: "sua parte está aguardando",
    part: "um pedaço da sua parte está aguardando",
    toBank: (end: string) => `dinheiro para seu banco, final ${end}`,
    toWallet: (end: string) => `USDC para sua carteira, final ${end}`,
    paidBank: (end: string) => `pago no seu banco, final ${end}`,
    paidWallet: (end: string) => `pago na sua carteira, final ${end}`,
    below:
      "Este mês está abaixo de zero, então isso é descontado do que entrar depois. Ninguém precisa nos mandar dinheiro.",
    failed: "Este extrato não carregou",
    save: "Salvar como arquivo",
    saving: "Salvando",
    saveFailed: didntSave,
    file: {
      name: (month: string) => `ruken-dinheiro-${month}.csv`,
      columns: { line: "Linha", game: "Jogo", amount: "Dólares americanos", why: "Motivo" },
    },
  },
  // A question about one line, or about held money.
  ask: {
    go: "Perguntar",
    title: "Perguntar sobre esta linha",
    held: "Perguntar sobre este dinheiro",
    heldMoney: "Dinheiro em espera",
    label: "Sua pergunta",
    hint: "Digite sua pergunta",
    about: (line: string) => `Perguntar sobre ${line}`,
    yours: (question: string) => `Você perguntou: ${question}`,
    line: "Uma pessoa do Ruken responde na sua caixa de entrada do Estúdio.",
    send: "Enviar",
    sending: "Enviando",
    failed: didntSend,
    sent: "Enviado. Uma pessoa responde na sua caixa de entrada do Estúdio.",
    asked: "Perguntado · aguardando resposta",
    answered: (when: string) => `O Ruken respondeu · ${when}`,
    empty: "Primeiro, digite sua pergunta.",
    long: (most: number) => `Use no máximo ${most} caracteres.`,
    many: (most: number) =>
      `Você pode fazer ${n(most, { one: "# pergunta", other: "# perguntas" })} por dia. Faça esta amanhã.`,
    late: (days: number) =>
      `Você pode perguntar até ${n(days, { one: "# dia", other: "# dias" })} depois que um extrato fica definitivo. Esse prazo acabou.`,
    /** In the terminal, where each line has a number. */ which: (last: number) => `Escolha uma linha de 1 a ${last}.`,
  },
  pool: {
    line: "Pague os criadores cujos clipes de fã e transmissões trazem jogadores para seus jogos.",
    part: (percent: string) => `${percent} do que seus jogos ganham`,
    change: "Mudar o fundo dos criadores",
    how: "Quanto do que seus jogos ganham",
    save: "Salvar",
    ask: "Pedir a todos",
    needs: "Antes, todo mundo que divide o dinheiro precisa dizer sim.",
    sharesAsked: "Você já fez um pedido a todos sobre as partes. Espere as respostas ou retire esse pedido primeiro.",
    today: "Alguém a quem você pediu hoje ainda não respondeu. Tente de novo amanhã.",
    leaving: "Alguém que divide o dinheiro está encerrando a conta. Tente de novo em duas semanas.",
    same: "Esse já é o plano para o mês que vem.",
    players,
    few: "Menos de 10 jogadores",
    paid: (amount: string, count: number) => `${amount} para ${n(count, { one: "# criador", other: "# criadores" })}`,
    clips: (count: string) => `${count} de clipes de fã`,
    streams: (count: string) => `${count} de transmissões`,
    brought: "Jogadores trazidos",
    payout: "Pago aos criadores",
    most: "Quem trouxe mais jogadores",
    who: "Contamos os jogadores que eram novos no jogo quando tocaram em Jogar no clipe ou na transmissão de um criador. Eles têm 30 dias para jogar pelo menos 15 minutos como membros pagantes.",
    howShared:
      "Se os clipes ou as transmissões não trouxerem ninguém em um mês, a parte deles vai para o outro lado. Se nenhum dos dois trouxer, ela fica com seu estúdio.",
    limited: (part: string) =>
      `Você perdeu dinheiro em outra parte este mês, então os criadores recebem no máximo ${part} do seu mês inteiro.`,
    game: "Um jogo",
    title: "Fundo dos criadores",
    off: "Desligado",
    split: "Como é dividido",
    half: "Metade para cada",
    parts: (clips: string, streams: string) => `Clipes de fã ${clips} · transmissões ${streams}`,
    wants: (name: string) => `${name} quer mudar o fundo dos criadores`,
    first: "Ele sai primeiro, antes de cada um receber sua parte. Nada muda até todo mundo dizer sim.",
    from: (day: string) => `A partir de ${day}`,
    now: "Agora",
    wanted: "Pedido",
    starts: (day: string) => `Começa em ${day} se todo mundo disser sim este mês.`,
    shares: (day: string) => `Partes a partir de ${day}`,
    before: (day: string, part: string) => `A partir de ${day}, ${part} vão primeiro para o fundo dos criadores.`,
    stops: (day: string) => `Desligado a partir de ${day}. Os criadores ficam com o que ganharam até lá.`,
    agreed: (day: string) => `Todo mundo disse sim a esta mudança a partir de ${day}.`,
    waiting: (names: string) => `Pedido feito · aguardando ${names}`,
    no: (name: string) => `Você disse não. Nada muda, e ${name} vê sua resposta.`,
    refused: (names: string) => `Quem disse não: ${names}. Por isso, nada muda.`,
    again: (day: string) => `Você pode pedir de novo em ${day}.`,
    ended:
      "Seu último pedido acabou e não mudou nada. Um pedido acaba depois de 7 dias, quando você o retira ou quando não dá mais para pedir a alguém que está nele.",
  },
  shares: {
    title: "Quem recebe uma parte",
    row: (name: string, now: string) => `${name} · agora ${now}`,
    fresh: (name: string) => `${name} · entrando`,
    you: "Você",
    agreed: "Todo mundo disse sim a estas partes. Para mudar, todos precisam dizer sim de novo.",
    soon: (day: string) => `Todo mundo disse sim. Estas partes começam em ${day}. Até lá, as antigas continuam.`,
    // An ask that is open while agreed shares haven't started yet.
    both: (day: string) => `As partes a que todo mundo disse sim começam em ${day}, e estas aguardam o sim de todos.`,
    alone: "Só você por enquanto.",
    aloneGo: "Dividir o dinheiro",
    change: "Mudar partes",
    see: "Ver o pedido",
    asked: (names: string) => `Pedido feito · aguardando ${names}`,
    oldStay,
    wants: (name: string) => `${name} quer mudar as partes`,
    wantsLine: "Todo mundo precisa dizer sim",
    look: "Dar uma olhada",
    saidYes: "Você disse sim",
    saidNo: "Você disse não",
    ended:
      "Seu último pedido acabou e não mudou nada. Um pedido acaba quando você o retira ou quando não dá mais para pedir a alguém que está nele.",
    // `who` goes before `what`: "Qualquer pessoa pode ver" + "seu nome e sua parte".
    seen: {
      anyone: "Qualquer pessoa pode ver",
      friends: (studio: string) => `Por enquanto, só os amigos de ${studio} podem ver`,
      each: "a parte de cada pessoa",
      named: "seu nome e sua parte",
      share: "sua parte",
      now: (who: string, what: string, studio: string) =>
        `${who} ${what} na página de dinheiro de ${studio}, mas nunca quanto é.`,
      later: (who: string, what: string, studio: string) =>
        `${studio} ganha uma página de dinheiro quando um jogo sair e a página do estúdio estiver no ar. ${who} ${what} nela, mas nunca quanto é.`,
      // For someone under 18 who is asked.
      member: `Você aparece lá como "${teamMember}", sem seu nome.`,
    },
  },
  // How you're paid. None of it shows while nobody can be paid.
  ways: {
    title: "Como você recebe",
    line: "Escolha uma forma. Uma mudança feita antes do dia 10 vale para o dia de pagamento daquele mês.",
    bank: (end: string) => `Dinheiro para seu banco, final ${end}`,
    wallet: (end: string) => `USDC para sua carteira, final ${end}`,
    here: "Sua parte vem para cá. Quem envia é a Coinflow.",
    said: "Seu banco recusou",
    change: "Mudar",
    cash: "Dinheiro",
    usdc: "USDC",
    toBank: (end: string) => `Para seu banco, final ${end}`,
    toWallet: (end: string) => `Para sua carteira, final ${end}`,
    noBank: "Nenhum banco ainda",
    noWallet: "Nenhuma carteira ainda",
    noWalletTitle: "Nenhuma carteira USDC ainda",
    noWalletLine: "Adicione uma primeiro.",
    addBank: "Adicionar um banco",
    addWallet: "Adicionar uma carteira",
    changeBank: "Mudar o banco",
    changeWallet: "Mudar a carteira",
    set: (day: string, way: string, next: string) =>
      `O pagamento de ${day} já está definido: ${way}. Uma mudança agora começa em ${next}.`,
    next: "Seu próximo pagamento",
    inBank: (amount: string) => `${amount} no seu banco`,
    inUsdc: (amount: string) => `${amount} em USDC`,
    nothing: "Nada ainda: sua parte espera por um banco ou uma carteira",
    // How a payday that is already set is made, inside `set`.
    setBank: "dinheiro para seu banco",
    setWallet: "USDC para sua carteira",
    walletSaid: "Seu pagamento não chegou à sua carteira",
    save: "Salvar",
    saving: "Salvando",
    failed: didntSave,
    saved: (day: string) => `Salvo. Pagamos você assim a partir de ${day}.`,
  },
  add: { gone: "Você saiu da conta, então nada foi salvo. Entre e tente de novo." },
  answer: { stuck: "Alguém neste pedido está encerrando a conta, então ele não pode ser concluído." },
  tax: { done: "Formulário fiscal pronto" },
  fans: {
    title: "Traga um fã",
    go: "Seu link",
    line: (studio: string) =>
      `Quando alguém assina o Ruken pelo seu link, metade do que essa pessoa acrescenta ao fundo dos autores vai para ${studio} por 12 meses, seja qual for o jogo que ela jogar.`,
    row: "Compartilhe seu link.",
    beta: "Os fãs que entram agora contam a partir do primeiro pagamento deles.",
    link: "Seu link",
    share: "Compartilhar seu link",
    shareName: "seu link",
    message: (studio: string) => `Entre no Ruken pelo link de ${studio}`,
    address: (handle: string) => `ruken.io/join/@${handle}`,
    none: "Nenhum fã ainda",
    noneLine:
      "Coloque seu link onde seus jogadores estão: na sua página do itch.io, nos seus vídeos, nas suas publicações.",
    noGame: "Seu link funciona quando um jogo seu tiver saído e sua página estiver no ar.",
    brought: "Fãs que você trouxe",
    count: fans,
    from: "vindos do seu link",
    inMonth: (amount: string, month: string) => `${amount} em ${month}`,
    months: "Mês a mês",
    ends: "Fim dos 12 meses do primeiro fã",
    ended: (count: number) =>
      n(count, {
        one: "Ainda contando · acabaram os 12 meses de # fã",
        other: "Ainda contando · acabaram os 12 meses de # fãs",
      }),
    rule: "O dinheiro vem do fundo dos autores, nunca do fã. Quem já era membro não conta.",
    who: "Você vê quantos entraram, nunca quem.",
  },
  // One line each, on pages that have words of their own.
  home: {
    title: "Dinheiro",
    none: "Nenhum dinheiro ainda",
    soFar: (month: string, amount: string) => `${start(month)} até agora: ${amount}`,
    asked: "Partes aguardando sua resposta",
  },
} satisfies MoneyWords;

export { connection, didntSend, isItYours, nobodyPays, taxFirst, teamMember };
