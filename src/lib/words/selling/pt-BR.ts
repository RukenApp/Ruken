import { countsIn } from "../counts.ts";
import type { SellingWords } from "./shape.ts";

// Every word a maker reads about extras, achievements and the Ruken kit, and the words of the check on them. The players' are in ../store.
const n = countsIn("pt-BR");
const connection = "Confira o Wi-Fi ou os dados móveis e tente de novo.";
const change = "Mudar";
const checked = "As mudanças são analisadas antes que os jogadores vejam.";
const send = "Enviar para análise";
const asked = "Avisamos na sua caixa de entrada do Estúdio quando a análise terminar.";
const letters = (used: number, most: number) => `${used} de ${most} caracteres.`;
const step = (now: number, all: number) => `Pergunta ${now} de ${all}`;
const waits = (waiting: number) => waiting ? ` · ${waiting} aguardando análise` : "";

export const words = {
  copy: "Copiar", change, connection, back: "Voltar", next: "Avançar", later: "Terminar depois", send, letters, step,
  failed: "Não deu certo. Tente de novo.", missing: "Isto não está aqui.", wait: "Espere um minuto e tente de novo.",
  state: {
    draft: "Falta terminar", waiting: "Aguardando análise", sent_back: "Devolvido", live: "No ar", retired: "Aposentada",
    in_store: "Na loja", over: "Temporada encerrada", off: "Fora da loja",
  },
  goOn: (question: number) => `continue da pergunta ${question}`,
  store: {
    title: "Loja", add: "Adicionar um extra",
    line: (game: string) => `Coisas que os jogadores podem comprar para ${game}. Você pode tirar uma da loja quando quiser; quem comprou continua com ela.`,
    empty: "Nada na loja ainda", emptyLine: "Venda níveis extras, um modo novo ou um passe de temporada. Os jogadores compram uma vez e ficam com ele.",
    tile: (selling: number, waiting: number) => `${selling} na loja${waits(waiting)}`,
    noRefunds: "Os jogadores não podem receber reembolso de extras, então analisamos cada um antes que ele entre na loja.",
    notOpen: "Os jogadores vão ver sua loja quando as compras abrirem.", ruken: "Sua loja está desligada enquanto olhamos denúncias.",
    gameOff: "Seu jogo está fora do Ruken, então a loja dele também está. Primeiro, coloque o jogo de volta.",
    failed: "Sua loja não carregou", sold: (shown: string, count: number) => n(count, { one: `${shown} vendido`, other: `${shown} vendidos` }), yours: (amount: string) => `${amount} para você depois das taxas`, fresh: "novo", unnamed: "Ainda sem nome", full: "Um jogo pode ter 20 extras.",
    until: (day: string) => `até ${day}`,
  },
  kinds: {
    keep: { name: "Algo para guardar", line: "Níveis, um modo, chapéus. A pessoa compra uma vez e é dela para sempre." },
    pass: { name: "Um passe de temporada", line: "Tudo o que você adicionar até um dia que você escolhe. A pessoa compra uma vez, e nunca renova." },
  },
  extra: {
    kind: "O que você está vendendo?", untilWhen: "Até que dia?", otherDay: "Outro dia",
    passLine: (day: string) => `Tudo o que você adicionar até ${day} está no passe. Depois desse dia, quem comprou fica com tudo.`,
    name: "Como ele se chama?", nameHint: "Os jogadores veem este nome na sua loja.", code: "O código dele:",
    says: "O que os jogadores recebem?", picture: "Adicionar uma imagem", newPicture: "Mudar a imagem", noPicture: "Tirar a imagem", none: "Sem imagem",
    price: (name: string) => `Quanto custa ${name}?`, youGet: (cut: string) => `Você recebe cerca de ${cut}`,
    cut: (cut: string, price: string) =>
      `Você recebe cerca de ${cut} de cada venda de ${price}. Antes, saem as taxas do cartão e os impostos; do que sobra, você fica com 70%. Você pode mudar o preço depois.`,
    last: "Confira e envie", lastLine: "Os jogadores não podem receber reembolso de extras, então uma pessoa confere se ele funciona antes que entre na loja.",
    rows: { kind: "Tipo", name: "Nome", says: "O que os jogadores recebem", picture: "Imagem", price: "Preço", lastDay: "Último dia" },
    waiting: (name: string) => `${name} está aguardando análise`, asked, toStore: "Voltar à Loja", checked, sentBack: "Por que devolvemos", change: "Sua mudança",
    off: "Tirar da loja", offAsk: (name: string) => `Tirar ${name} da loja?`, offYes: "Tirar", offNo: "Manter na loja",
    offLine: (count: number) => "Ninguém mais pode comprar. " +
      (count === 0 ? "" : count === 1 ? "A pessoa que comprou continua com ele. " : n(count, { one: "A # pessoa que comprou continua com ele. ", other: "As # pessoas que compraram continuam com ele. " })) + "Você pode colocar de volta quando quiser.",
    offDone: (name: string) => `${name} saiu da loja.`, on: "Colocar de volta na loja",
    remove: "Excluir este extra", removeAsk: "Excluir este extra?", removeChange: "Excluir esta mudança", removeChangeAsk: "Excluir esta mudança?",
  },
  wrong: {
    kind: "Escolha o que você está vendendo.", lastDay: "Escolha um dia entre hoje e daqui a um ano.", name: "Dê um nome de 1 a 40 caracteres.",
    code: "Um código tem letras minúsculas, números e hifens, até 40.", codeUsed: "Seu jogo já usa esse código. Escolha outro nome ou código.",
    noCode: "Este nome não tem nenhuma letra de A a Z nem número para formar um código. Escreva um código por conta própria, como frog-island.",
    codeSent: "O código não pode mudar depois que você envia para análise, porque seu jogo pode estar usando.",
    says: "Diga o que os jogadores recebem, em até 300 caracteres.", price: (prices: string) => `Escolha um destes preços: ${prices}.`,
    noChange: "Não há mudança para excluir. Use take-off para tirar este extra da loja.",
    onlyRetire: "Não há mudança para excluir. Uma conquista que já saiu não pode ser excluída, só aposentada.",
    notOut: "Ninguém pode ganhar esta ainda, então exclua em vez disso.", retired: "Esta está aposentada, então não pode mudar.",
    how: "Diga como ganhar, em até 80 caracteres.", secret: "Ela é secreta até um jogador ganhar? Diga sim ou não.",
    unfinished: "Primeiro, responda a todas as perguntas.", nothingToSend: "Não há mudança para enviar. Mude algo primeiro.", notSent: "Primeiro, envie seu jogo para análise.",
    changed: "Isto mudou enquanto você estava aqui. Carregue a página de novo.",
  },
  achievements: {
    title: "Conquistas", add: "Adicionar uma conquista", starting: "Nova conquista", line: "Seu jogo avisa o Ruken quando um jogador ganha uma. Copie o código dela para o seu jogo.",
    empty: "Nenhuma conquista ainda", emptyLine: "Dê aos jogadores um objetivo, como \"Pegue 100 moedas\". Seu jogo avisa o Ruken quando eles conseguem.",
    closed: "Você ainda não pode enviar conquistas para análise. O que você fez está salvo.",
    gameOff: "Seu jogo está fora do Ruken, então ninguém pode analisar isto. Primeiro, coloque o jogo de volta.",
    tile: (live: number, waiting: number) => `${live} no ar${waits(waiting)}`,
    full: "Um jogo pode ter 100 conquistas. As aposentadas não contam.", failed: "Suas conquistas não carregaram", have: "têm", fresh: "Nova", secret: (name: string) => `Secreta: ${name}`,
    secretLine: "Escondida até um jogador ganhar", kept: "Os jogadores que já têm ficam com ela", how: "Como seu jogo avisa o Ruken",
    name: "Como ela se chama?", code: "O código dela:", codeLine: "Seu jogo envia isto quando um jogador a ganha.",
    earn: (name: string) => `Como um jogador ganha "${name}"?`, earnHint: "Os jogadores veem isto embaixo do nome.",
    hide: (name: string) => `Manter "${name}" secreta até um jogador ganhar?`, hideYes: "Sim, manter secreta",
    hideYesLine: "Cada jogador vê \"Conquista secreta\" até ganhar.", hideNo: "Não, mostrar", hideNoLine: "Os jogadores veem o nome dela e como ganhar.",
    share: (percent: string) => `${percent} dos jogadores têm.`, rows: { name: "Nome", how: "Como ganhar", secret: "Secreta", code: "Código" },
    isSecret: "Sim, até um jogador ganhar", isShown: "Não, os jogadores veem", checked, asked, waiting: (name: string) => `${name} está aguardando análise`,
    retire: "Aposentar esta conquista", retireAsk: (name: string) => `Aposentar ${name}?`,
    retireLine: "Os jogadores que já têm ficam com ela. Ninguém mais pode ganhar. Você não pode trazê-la de volta.", retireChange: "Sua mudança nela também é excluída.", retireYes: "Aposentar", retireNo: "Manter",
    toRoom: "Voltar a Conquistas", remove: "Excluir esta conquista", removeAsk: "Excluir esta conquista?", removeChange: "Excluir esta mudança", removeChangeAsk: "Excluir esta mudança?",
  },
  kit: {
    title: "Kit do Ruken", line: "Pequenas peças que seu jogo pode usar. Adicione uma linha e use o que precisar.", guide: "Guia",
    guideTo: (piece: string) => `Guia: ${piece}`, tile: "Conquistas e o cartão de compra", tileClosed: "Cartão de compra, pausa e som",
    failed: "O que você configurou não carregou", first: "Coloque antes do script do seu jogo.", setUp: (count: number) => n(count, { one: "# configurado.", other: "# configurados." }),
    achievements: "Seu jogo envia uma linha quando um jogador ganha uma.", card: "O cartão de compra", cardLine: "Abre sua loja dentro do jogo.",
    events: "Eventos para Números", eventsLine: "Conte quando um nível começa e termina, para ver onde os jogadores param.",
    lines: {
      earn: "Coloque isto onde um jogador ganha a conquista.", buy: "Coloque isto em um botão de compra no seu jogo. O Ruken pergunta ao jogador antes que ele pague.",
      owns: "Isto é true quando o jogador já tem o extra. É false até o Ruken responder, então pergunte cada vez que precisar saber.", event: "Coloque isto onde acontece.", stat: "Envie uma pontuação ou um tempo como número inteiro.",
      onpause: "Pare seu jogo enquanto paused for true.", onmute: "Desligue o som enquanto muted for true. O Ruken mostra um botão Som quando seu jogo tem esta linha.",
    },
    example: (code: string) => `${code} é um exemplo. Coloque seu próprio código ali.`,
    awardCodes: "Achar o código de cada conquista", extraCodes: "Achar o código de cada extra", pauses: "Pausa e som",
    pause: "Se seu jogo não para quando o Ruken o pausa, ele continua atrás do menu.",
    add: "Adicionar", stat: "Uma melhor pontuação ou tempo", event: "Algo que acontece", name: "O que é?",
    lower: "Quanto menor, melhor", higher: "Quanto maior, melhor", stop: "Parar", stopped: "Parado",
    full: "Um jogo pode ter 20 estatísticas e eventos, contando os que você parou.", closed: "Você ainda não pode adicionar estatísticas e eventos.",
    yours: "Suas estatísticas e eventos", better: "Qual é melhor?", toOne: (does: string, name: string) => `${does}: ${name}`, stopAsk: (name: string) => `Parar ${name}?`,
    stopLine: "Nada mais é guardado para isto. Os números continuam em Números, e você pode começar de novo.", keep: "Continuar", again: "Começar de novo",
  },
  numbers: {
    most: "Mais ganhas", rarest: "Mais raras", stats: "Melhores pontuações e tempos", events: "O que acontece no seu jogo",
    people: (shown: string, count: number) => n(count, { one: `${shown} pessoa`, other: `${shown} pessoas` }), times: (shown: string, count: number) => n(count, { one: `${shown} vez`, other: `${shown} vezes` }), middle: (value: string) => `O valor do meio é ${value}`,
    none: "Nada ainda", earned: "Você ganhou", fees: "De extras, depois das taxas",
  },
  // The check by a person at Ruken, and one game's store turned off.
  check: {
    extra: "Extra", achievement: "Conquista", language: "Idioma", edition: "Versão", locked: "Bloqueado", unlocked: "Desbloqueado", now: "Na loja agora", waiting: "Aguardando",
    play: "Jogue com o extra bloqueado e depois desbloqueado.", earn: "Ganhe a conquista no jogo. Um aviso aparece quando o jogo envia o código.",
    editionPlay: "Jogue esta versão desde o começo. Procure algo que as respostas dela deixam de fora.",
    editionRows: { says: "O que os jogadores leem", age: "Idade", files: "Os arquivos dela", content: "O que disseram que há nela", scan: "O que nossa verificação encontrou" },
    editionPlays: { live: "Os arquivos dela são os que os jogadores têm agora. Só o texto ou as respostas mudaram.", waiting: "Os jogadores ainda não têm estes arquivos." },
    editionBytes: (size: string) => `${size} no total`, newFiles: "Os arquivos dela",
    letInVersion: { new: (name: string) => `Aceitar ${name}? Os jogadores podem escolhê-la na hora.`, change: (name: string) => `Aceitar as mudanças em ${name}? Os jogadores as recebem na hora.` },
    plays: { live: "Esta é a versão que os jogadores têm agora.", waiting: "Esta é a versão que aguarda análise. O jogo ainda não saiu." },
    // True of one that players can't see yet, too: its game may not be out, or its maker took it out of the store.
    letIn: { new: (name: string) => `Aceitar ${name}? Seu sim vale na hora.`, change: (name: string) => `Aceitar as mudanças em ${name}? Seu sim vale na hora.` },
    noKit: "Este jogo não usa o kit do Ruken.", why: "Por que devolver?", note: "Conte mais ao autor", accepted: "Aceito.",
    returned: "Devolvido. Avisamos o autor.", reason: "Escolha um motivo.", old: "O autor mudou isto. Olhe a versão nova.",
    noGame: "Não há uma versão deste jogo para jogar, então isto ainda não pode entrar. Devolva ou espere os arquivos do jogo.",
    closed: "O Ruken ainda não aceita conquistas. Esta pode esperar, ou você pode devolvê-la.",
    over: "Esta temporada já acabou. Devolva para que o autor escolha um novo último dia.",
  },
  off: {
    title: "Loja", go: "Desligar a loja dele", ask: (game: string) => `Desligar a loja de ${game}?`,
    line: (game: string, maker: string) => `Ninguém pode começar a comprar os extras de ${game} até ela ser ligada de novo. Um pagamento que já começou ainda pode terminar. ` +
      `Os jogadores ficam com o que compraram, e o jogo continua no ar. ` +
      `${maker} vê: "Sua loja está desligada enquanto olhamos denúncias."`,
    why: "Por quê?", by: (who: string, when: string) => `Loja desligada · por ${who} · ${when}. Os jogadores ficam com o que compraram.`, on: "Ligar a loja dele",
  },
} satisfies SellingWords;
