import { words as money, connection, didntSend, isItYours, nobodyPays, taxFirst, teamMember } from "../money/pt-BR.ts";
import { countsIn } from "../counts.ts";
import type { MoneyPageWords } from "./shape.ts";

const n = countsIn("pt-BR");
const starts = "As novas partes começam no mês seguinte ao sim de todo mundo.";
const feesFirst = "Antes, saem os impostos e as taxas de pagamento.";

export const words = {
  ...money,
  shares: {
    ...money.shares,
    edit: {
      title: "Mudar partes", line: (studio: string) => `Quem recebe quanto do dinheiro de ${studio}. ${starts}`,
      now: (percent: string) => `agora ${percent}`, share: (name: string) => `Parte de ${name}, em porcentagem`,
      add: "Adicionar uma pessoa", address: "Endereço dela no Ruken", addGo: "Adicionar", remove: (name: string) => `Tirar ${name}`,
      right: "Soma 100%", over: (total: number, off: number) => `Isso dá ${total}%. Tire ${off}.`, under: (total: number, more: number) => `Isso dá ${total}%. Acrescente ${more}.`,
      instead: "Você já fez um pedido. Se pedir de novo, o novo pedido toma o lugar dele, e todas as outras pessoas precisam responder outra vez.",
      go: "Pedir a todos", sending: "Pedindo", failed: didntSend,
    },
    waiting: {
      title: "Aguardando todo mundo", yes: "Sim", none: "Aguardando", no: "Disse não",
      refused: (name: string) => `${name} disse não, então as partes antigas continuam. Converse com ${name} e peça de novo.`, back: "Retirar", again: "Pedir de novo",
      wait: (names: string, day: string) => `Quem disse não: ${names}. Por isso, as partes antigas continuam. Você pode pedir de novo em ${day}.`,
      againLine: "Se você pedir de novo, todas as outras pessoas precisam responder outra vez.",
    },
    wrong: {
      whole: "Use números inteiros de 1 a 100.", nobody: "Você não pode adicionar essa pessoa. Confira o endereço.", oneOf: "Você não pode adicionar uma dessas pessoas. Confira os endereços.", sum: "As partes precisam somar 100%.", twice: "Essa pessoa já está na lista.",
      full: (most: number) => `Até ${most} pessoas podem dividir o dinheiro de um estúdio.`, same: "Estas já são as partes atuais. Mude uma primeiro.",
      open: "Algo mudou no seu último pedido. Veja isso primeiro.", many: "Você mudou as partes muitas vezes nesta hora. Espere um pouco e tente de novo.",
      wait: (names: string, day: string) => `Quem disse não: ${names}. Você pode pedir de novo em ${day}.`,
      today: (names: string) => `Você já pediu hoje a ${names}. Pode pedir de novo amanhã.`,
      fresh: (most: number) => `Você pode pedir a ${n(most, { one: "# pessoa nova", other: "# pessoas novas" })} por dia. Tire alguém ou peça amanhã.`,
      leaving: "Alguém que divide o dinheiro está encerrando a conta, então as partes ainda não podem mudar. Tente de novo em duas semanas.",
      pool: "Você já fez um pedido a todos sobre o fundo dos criadores. Espere as respostas ou retire esse pedido primeiro.",
      over: "Este pedido acabou, então sua resposta não pode mudar.", changed: "Alguém acabou de mudar a resposta. Olhe de novo antes de pedir outra vez.",
    },
  },
  // One ask, as each person in it reads it. Some have never made a game. `today` shows while nobody can be paid.
  answer: {
    title: (name: string) => `${name} quer mudar as partes`, line: (studio: string) => `Isto muda quem recebe uma parte do dinheiro de ${studio}. As novas partes começam no mês seguinte ao sim de todo mundo. Até lá, nada muda.`,
    what: (studio: string) => `${studio} faz jogos no Ruken. Uma parte é o que cabe a você do dinheiro que esses jogos ganham.`,
    list: "Partes agora e depois", listPast: "Partes antes e depois",
    from: (before: string, after: string) => `${before} → ${after}`, same: (percent: string) => `${percent}, igual`,
    fromSaid: (before: string, after: string) => `agora ${before}, depois ${after}`, fromSaidPast: (before: string, after: string) => `antes ${before}, depois ${after}`,
    today: nobodyPays, lose: "Você não vai mais ter uma parte.",
    ...money.answer,
    yes: "Sim, tudo bem", no: "Não, deixe como está", sending: "Enviando", failed: didntSend,
    saidYes: (names: string) => `Você disse sim. Aguardando ${names}.`, saidNo: (name: string) => `Você disse não. As partes antigas continuam, e ${name} vê sua resposta.`,
    change: "Mudar minha resposta", agreed: (day: string) => `Todo mundo disse sim. Estas partes começam em ${day}.`,
    replaced: "Partes mais novas tomaram o lugar destas.",
    gone: "Este pedido acabou e não mudou nada.",
  },
  add: {
    title: "Onde devemos pagar você?", done: "Onde pagamos você", bank: "Um banco", wallet: "Uma carteira USDC",
    bankLine: "A Coinflow faz os pagamentos e guarda os dados do seu banco. Nós guardamos os 4 últimos números e o país do seu banco.", form: "Formulário da Coinflow para seu banco",
    formLine: "Você digita os dados do banco no formulário da Coinflow. Ela também verifica quem você é ali.", open: "Abrir o formulário da Coinflow", opening: "Abrindo", close: "Fechar o formulário", noPad: "Não dá para usar um controle neste formulário. Use o toque, um mouse ou um teclado.", down: "O formulário da Coinflow não carregou. " + connection,
    checking: "A Coinflow está verificando", unfinished: "O formulário da Coinflow não foi concluído, então nenhum banco foi salvo. Abra-o de novo quando quiser.",
    notSaved: "Não conseguimos falar com a Coinflow, então seu banco ainda não foi salvo. Tente de novo.",
    refused: "Esse banco recusou da última vez. Adicione outro ou tente este de novo.", tryAgain: "Tentar este banco de novo",
    walletRefused: "Um pagamento não chegou a esta carteira da última vez. Adicione outra ou tente esta de novo.", tryWallet: "Tentar esta carteira de novo",
    older: (end: string) => `Você já teve antes o banco com final ${end}. Quer que a gente volte a pagar nele?`, useIt: "Usar este banco",
    ...money.add,
    walletLine: "Guardamos este endereço para poder pagar você. As pessoas do Ruken que cuidam do dia de pagamento só veem o final dele.",
    usdc: "USDC é dinheiro digital. 1 USDC é feito para valer 1 dólar americano.",
    twice: "Confira duas vezes. Dinheiro enviado para um endereço errado não volta.", network: (network: string) => `Precisa ser uma carteira USDC na rede ${network}.`,
    address: "Endereço da sua carteira USDC", walletWrong: "Esse endereço de carteira não parece certo. Confira e tente de novo.",
    yours: isItYours, yes: "Sim, é minha", no: "Não, mudar",
    saved: "Salvo", bankFrom: (day: string, end: string) => `A partir de ${day}, pagamos no banco com final ${end}.`, walletFrom: (day: string, end: string) => `A partir de ${day}, pagamos na carteira com final ${end}.`,
    bankTax: (end: string) => `Sua parte vai para o banco com final ${end} quando o formulário fiscal for entregue.`, walletTax: (end: string) => `Sua parte vai para a carteira com final ${end} quando o formulário fiscal for entregue.`,
    told: "Também avisamos na sua caixa de entrada do Estúdio.", finish: "Pronto", later: "Depois",
  },
  // Before a way to be paid is saved.
  sure: {
    title: "É você?", line: "Isto muda para onde seu dinheiro vai, então confirmamos antes.", formLine: "Este formulário diz quem recebe, então confirmamos antes.", yoursLine: "Seu sim nos deixa pagar nesta carteira, então confirmamos antes.", password: "Sua senha", code: (end: string) => `Os 6 números que mandamos por SMS para o celular com final ${end}`,
    emailCode: "Os 6 números que mandamos para seu e-mail", sent: "Enviamos seu código.", sentAgain: "Enviamos um código novo. Use o mais recente.", unsent: "Não conseguimos mandar um código por SMS agora. Use sua senha.",
    empty: "Primeiro, digite sua senha.", emptyCode: "Primeiro, digite os 6 números.", checking: "Conferindo", failed: "Não deu certo. " + connection,
    wrongPassword: "Essa não é a sua senha. Tente de novo.", wrongCode: "Esses números não conferem. Tente de novo.", text: "Receber um código por SMS", texting: "Enviando SMS", usePassword: "Usar minha senha",
    noText: "Não conseguimos mandar o SMS. Tente de novo ou use sua senha.", many: "Muitas tentativas. Espere um pouco e tente de novo.", old: "Isso demorou um pouco, então precisamos confirmar de novo.", go: "Continuar",
  },
  tax: {
    title: "Formulário fiscal", line: "A lei diz que precisamos dele antes de pagar você.", short: taxFirst, where: "Onde você paga impostos?", us: "Nos Estados Unidos", other: "Em outro lugar",
    open: "Abrir o formulário", form: "O formulário fiscal", safe: "O Ruken nunca vê seu número fiscal.", said: "Onde você disse que paga impostos",
    notDone: "Ainda não soubemos se o formulário está pronto. Se você enviou, volte um pouco mais tarde. Se não enviou, abra-o de novo.", down: "O formulário não carregou. " + connection,
    ...money.tax, doneLine: "Se algo mudou, mude aqui.", change: "Mudar", keep: "Deixar como está",
    kept: "Se você não enviou o formulário novo, o antigo continua valendo.",
    goesOn: "Seu pagamento não para enquanto um formulário alterado é verificado.",
  },
  // On the join page, from one maker's link.
  join: {
    from: (maker: string) => `Você está entrando pelo link de ${maker}.`,
    line: (maker: string) => `Quando você pagar uma assinatura, metade do que você acrescenta ao fundo dos autores vai para ${maker} por 12 meses. Você não paga nada a mais por isso.`,
  },
  // Open to anyone. It never holds an amount.
  split: {
    title: (studio: string) => `Como o dinheiro de ${studio} é dividido`, address: (handle: string) => `ruken.io/@${handle}/money`,
    line: (address: string) => `Qualquer pessoa pode ver esta página em ${address}. Todo estúdio com um jogo lançado e a própria página no ar tem uma. Ela mostra partes, nunca valores.`,
    pool: (part: string) => `Primeiro, ${part} vão para o fundo dos criadores, para os criadores cujos clipes de fã e transmissões trazem jogadores. O que sobra é dividido assim:`,
    lineFriends: (studio: string, address: string) => `Por enquanto, só os amigos de ${studio} podem ver esta página em ${address}. Todo estúdio com um jogo lançado e a própria página no ar tem uma. Ela mostra partes, nunca valores.`,
    today: `${nobodyPays} É assim que vai funcionar a partir do lançamento.`,
    extra: "Quando você compra um extra", fees: feesFirst, ruken: "Ruken",
    play: "Quando os membros jogam", playLine: "Metade de cada assinatura, depois dos impostos e das taxas de pagamento, vai para o fundo dos autores. A parte de cada membro vai para os jogos que ele jogou, pelo tempo que passou em cada um.",
    fan: "Um estúdio que traz alguém novo para o Ruken recebe metade do que esse membro acrescenta ao fundo, por 12 meses.",
    inside: (studio: string) => `Dentro de ${studio}`, member: teamMember,
  },
  inbox: {
    pool: (name: string) => `${name} quer mudar o fundo dos criadores`,
    earned: (month: string) => `Seu pagamento de criador de ${month}`,
    final: (month: string) => `Seu extrato de ${month} está definitivo`, made: (studio: string, amount: string) => `${studio} · ${amount}`,
    paid: (amount: string) => `Enviamos ${amount} para você`, paidBank: (end: string) => `Para seu banco, final ${end}. O banco pode demorar um pouco para mostrar.`, paidWallet: (end: string) => `Para sua carteira USDC, final ${end}`,
    bankNo: "Seu banco recusou", walletNo: "Seu pagamento não chegou à sua carteira", noLine: (amount: string) => `Seu dinheiro (${amount}) está seguro conosco. Corrija, e o dinheiro vai no próximo dia de pagamento em que você puder receber.`, noNext: "Corrija, para que seu próximo pagamento possa chegar a você.", fix: "Corrigir",
    changed: "Mudou onde pagamos você", changedBank: (end: string) => `Agora é o banco com final ${end}. Não foi você? Mude sua senha agora e depois confira para onde seu dinheiro vai.`, changedWallet: (end: string) => `Agora é a carteira com final ${end}. Não foi você? Mude sua senha agora e depois confira para onde seu dinheiro vai.`,
    confirm: isItYours, confirmLine: "Não enviamos nada para ela até você dizer sim.", tax: "Seu formulário fiscal precisa de correção", taxLine: "Não podemos pagar você até ele estar certo.",
    held: (amount: string) => `${amount} em espera enquanto olhamos`, heldPaid: (amount: string) => `Olhamos. Devolvemos ${amount} ao que você tem a receber`, heldFake: (amount: string) => `Olhamos. Devolvemos ${amount} ao fundo dos autores`,
    shares: (name: string) => `${name} quer mudar as partes`, sharesLine: "Todo mundo precisa dizer sim", look: "Dar uma olhada",
    agreed: "Todo mundo disse sim às novas partes", agreedLine: (studio: string, day: string) => `${studio} · a partir de ${day}`,
    answer: "O Ruken respondeu à sua pergunta sobre dinheiro", about: (month: string, line: string) => `Extrato de ${month} · ${line}`,
  },
  /** A computer someone lets use their Ruken: on the page where they say yes, and what an older one is told. */
  computer: {
    reads: "Ele também pode ver o que você ganha.",
    again: "Este computador ainda não pode ver seu dinheiro. Digite npx @ruken/cli sign-in e aperte Sim para que ele possa.",
  },
  /** On the delete card. `money` and `cant` promise no pay: for an account on hold, held money, a debt, and a check that failed. */
  leaving: {
    owed: (amount: string) => `Devemos ${amount} a você. Pagamos primeiro e depois excluímos sua conta.`, earned: "Você ganhou dinheiro que ainda não pagamos. Pagamos primeiro e depois excluímos sua conta.",
    after: (day: string) => `Você pode mudar de ideia antes de ${day}. Depois disso, seu progresso salvo, suas avaliações e tudo o que você comprou somem para sempre.`, noWay: "Primeiro, adicione uma forma de receber, ou não poderemos pagar você.", add: "Adicionar forma de receber",
    ifNo: "Se seu banco recusar depois disso, não poderemos pagar você.", ifWalletNo: "Se o endereço da sua carteira estiver errado, não poderemos pagar você.",
    taxFirst: "Primeiro, preencha seu formulário fiscal, ou não poderemos pagar você.", tax: "Abrir o formulário fiscal",
    yoursFirst: "Primeiro, diga que a carteira é sua, ou não poderemos pagar você.", yours: "Ver sua carteira",
    checkFirst: "Primeiro, a Coinflow precisa verificar quem você é, ou não poderemos pagar você.", check: "Abrir o formulário da Coinflow",
    // Once they have asked, only an account they keep can do any of the four.
    keepFirst: "Para fazer isso, mantenha sua conta.",
    checking: "A Coinflow está verificando quem você é. Se a verificação passar, pagamos você primeiro e depois excluímos sua conta.",
    wait: (days: number) => `Pagar você pode levar até ${n(days, { one: "mais # dia", other: "mais # dias" })}. Depois disso, sua conta é excluída, mesmo que não tenhamos conseguido pagar você.`,
    late: (days: number) => `Excluir sua conta pode levar até ${n(days, { one: "mais # dia", other: "mais # dias" })}.`,
    money: "Há dinheiro aqui que ainda não pagamos a você.",
    cant: "Não podemos pagar você agora. Se você excluir sua conta, talvez não receba este dinheiro.",
    young: "Não podemos pagar você antes dos 18 anos. Se você excluir sua conta, não poderemos pagar depois.",
    sharers: "Quem divide o dinheiro do seu estúdio também para de ganhar com ele nesse momento.",
  },
  // The page that stands in for Coinflow's form where the money is pretend. Real makers never see it.
  testForm: {
    title: "Formulário de teste", line: "Isto fica no lugar da Coinflow enquanto o dinheiro é de mentira. Não digite um banco de verdade.",
    end: "Os 4 últimos números de um banco inventado", story: "O que acontece com um pagamento", stories: { fine: "Ele chega", refused: "O banco recusa", "back-late": "Ele volta mais tarde" },
    check: "A verificação de identidade", checks: { passed: "Passou", waiting: "Ainda verificando", failed: "Não passou" },
    save: "Salvar o banco", only: "Enviar só a verificação", leave: "Sair do formulário", wrong: "Digite 4 números.",
    taxLine: "Isto fica no lugar do formulário fiscal enquanto o dinheiro é de mentira. Não digite um número fiscal de verdade.", tax: "O que acontece com o formulário", taxes: { done: "Está pronto", fix: "Precisa de correção" }, send: "Enviar o formulário",
  },
} satisfies MoneyPageWords;
