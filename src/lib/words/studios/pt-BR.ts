import { countsIn } from "../counts.ts";
import type { StudiosWords } from "./shape.ts";

const n = countsIn("pt-BR");
const people = (count: number) => count === 1 ? "Só você" : n(count, { one: "# pessoa", other: "# pessoas" });
const games = (count: number) => n(count, { one: "# jogo", other: "# jogos" });

export const words = {
  locale: "pt-BR",
  role: { owner: "Admin", edit: "Pode editar", numbers: "Pode ver números" },
  roleLine: {
    owner: "Tudo, incluindo a equipe, os preços e tirar um jogo do Ruken.",
    edit: "Páginas dos jogos, clipes, atualizações, conquistas e conversas. Um admin diz sim a cada mudança antes da nossa análise. Não inclui a equipe, os preços nem tirar um jogo do ar.",
    numbers: "Só números e avaliações. Não pode mudar nada.",
  },
  /** The way to the team, on Your games. */
  tile: { own: "Seu próprio estúdio", team: (role: string) => `${role} · equipe e ajustes`, switch: "Seus estúdios", yours: "Você trabalha em" },
  numbersOnly: "Aqui você pode ver números. Toque em um jogo para ver os números e as avaliações dele. Você não pode mudar nada.",
  notLive: "Ainda não está no ar, então não há números nem avaliações para ver.",
  noGames: "Nenhum jogo aqui ainda. Um admin adiciona os jogos.",
  switch: {
    title: "Seus estúdios", line: "Escolha em qual você quer trabalhar.", own: "Só você", row: (role: string, count: number) => `${role} · ${games(count)}`,
    now: "Você está trabalhando aqui", start: "Criar um estúdio", team: (studio: string) => `Equipe de ${studio}`,
  },
  /** A studio Ruken paused, for its team. */
  paused: {
    title: (studio: string) => `${studio} está em pausa`, closed: (studio: string) => `${studio} fechou`, row: (role: string) => `${role} · em pausa pelo Ruken`,
    askOwner: "Os admins sabem o motivo.", stays: "Os jogos dele continuam onde estão. O estúdio abre de novo sozinho.", leaveLine: "Se ele abrir de novo, um admin pode convidar você de volta.",
    // As the page of a paused account says them (words/site, `held`), which only the pages about the site may read.
    until: (day: string) => `Até ${day}.`, forGood: "Ele foi fechado para sempre.", why: "Motivo",
    reasons: {
      hateful: "Conteúdo ofensivo ou de ódio", sexual: "Conteúdo sexual", scam: "Golpe ou coleta de dados das pessoas", copied: "Cópia do trabalho de outra pessoa",
      harassment: "Perseguição a alguém", fraud: "Fraude", threats: "Ameaças", other: "Quebra das nossas regras",
    },
    asked: "Vamos olhar de novo. Avisamos em breve.", kept: "Olhamos de novo. Nossa decisão continua a mesma.", help: "Pedir ajuda",
  },
  start: {
    title: "Como seu estúdio se chama?", line: "Um estúdio novo tem página, jogos e equipe próprios. Sua página e seus jogos continuam como estão.",
    name: "Nome do estúdio", address: "Endereço dele", hint: (handle: string) => `Página dele: ruken.io/@${handle || "..."}`,
    go: "Criar o estúdio", busy: "Criando", young: "Você pode criar um estúdio quando fizer 18 anos. Antes disso, um amigo pode convidar você para o dele.",
  },
  team: {
    title: (studio: string) => `Equipe de ${studio}`, count: people, back: "Seus jogos", you: (name: string) => `${name} (você)`,
    shown: "aparece na página", hidden: "não aparece na página", show: "Mostrar meu nome na página do estúdio", young: "Você não aparece na página do estúdio enquanto tiver menos de 18 anos.",
    invite: "Convidar alguém", waiting: (role: string) => `${role} · aguardando um sim`, takeBack: "Retirar", takeBackOf: (name: string) => `Retirar o convite para ${name}`,
    change: (name: string) => `Mudar o que ${name} pode fazer`, who: "Quem pode fazer o quê", page: "A página do estúdio",
    money: "Estar na equipe nunca muda a parte de ninguém no dinheiro.", leave: (studio: string) => `Sair de ${studio}`,
  },
  invite: {
    title: (studio: string) => `Convidar para ${studio}`, address: "Nome ou link da pessoa no Ruken", example: "leo ou ruken.io/@leo", role: "O que ela pode fazer",
    go: "Enviar convite", busy: "Enviando", sent: (name: string) => `Convite enviado para ${name}`, back: (name: string) => `Convite para ${name} retirado`,
  },
  change: {
    title: (name: string) => `O que ${name} pode fazer`, save: "Salvar", busy: "Salvando", remove: (name: string) => `Remover ${name} da equipe`,
    owner: (name: string) => `Tornar ${name} admin?`, ownerLine: (name: string) => `${name} vai poder mudar os preços e a equipe, e tirar jogos do Ruken. Você pode voltar atrás quando quiser.`,
    ownerYes: "Tornar admin", keep: "Deixar como está",
    removeAsk: (name: string) => `Remover ${name} da equipe?`, removeLine: (name: string) => `${name} não vai mais poder abrir os jogos do estúdio. O que ${name} fez continua.`, removeYes: "Remover",
    saved: { owner: (name: string) => `${name} agora é admin`, edit: (name: string) => `${name} agora pode editar`, numbers: (name: string) => `${name} agora só pode ver números` }, removed: (name: string) => `${name} saiu da equipe`,
    notOwner: "Essa pessoa não pode ser admin agora.", notEditor: "Essa pessoa só pode ver números agora.",
  },
  leave: {
    ask: (studio: string) => `Sair de ${studio}?`, line: "Você não vai mais poder abrir os jogos dele. Um admin pode convidar você de volta.", yes: "Sair", stay: "Ficar na equipe",
    who: (studio: string) => `Quem assume ${studio}?`, whoLine: "Só você é admin, então alguém precisa cuidar dos jogos quando você sair. A pessoa vira admin na hora, e nós avisamos.",
    heir: "Vira admin. Todo o resto continua como está.",
    keep: "Deixar os jogos com o Ruken", keepLine: "O estúdio fecha. Mantemos os jogos no ar, para os jogadores ficarem com o progresso salvo e o que compraram.",
    off: "Tirar os jogos do Ruken", offLine: "O estúdio fecha. Os jogadores não podem mais encontrar nem jogar os jogos dele.",
    go: (name: string) => `Tornar ${name} admin e sair`, busy: "Saindo", next: "Avançar",
    sure: (studio: string) => `Fechar ${studio} para sempre?`, sureKeep: "A página e a equipe deixam de existir, e o Ruken cuida dos jogos. Ninguém pode desfazer isso.", sureOff: "A página, a equipe e os jogos deixam de existir. Ninguém pode desfazer isso.", sureYes: "Fechar",
  },
  join: {
    title: (by: string, studio: string) => `${by} convidou você para ${studio}`,
    as: { owner: "Você seria admin. Pode mudar tudo, incluindo a equipe, os preços e tirar um jogo do Ruken.",
      edit: "Você poderia editar: muda páginas dos jogos, clipes, atualizações, conquistas e conversas, e um admin diz sim a cada mudança antes da análise do Ruken.",
      numbers: "Você veria os números e as avaliações do estúdio. Não pode mudar nada." },
    seen: "Seu nome e sua foto aparecem na página do estúdio. Você pode desligar isso quando quiser.", seenYoung: "A equipe pode ver seu nome. Você não aparece na página do estúdio enquanto tiver menos de 18 anos.",
    yes: (studio: string) => `Entrar em ${studio}`, no: "Recusar", busy: "Entrando",
    gone: "Este convite foi retirado", goneLine: "Se você acha que foi engano, fale com quem mandou.", inbox: "Voltar à caixa de entrada", inboxName: "Caixa de entrada",
  },
  notice: {
    asked: (by: string, studio: string) => `${by} convidou você para ${studio}`, askedLine: "Veja o que você poderia fazer lá",
    handed: (studio: string) => `Agora você é admin de ${studio}`, handedLine: "Você pode mudar tudo lá.",
    held: (studio: string) => `O Ruken pausou ${studio}`, back: (studio: string) => `${studio} voltou`, warned: (studio: string) => `${studio} recebeu uma advertência`,
    joined: (name: string) => `${name} entrou na equipe`,
  },
  wrong: {
    name: "Dê um nome de 1 a 40 caracteres.", handle: "Use de 3 a 30 letras minúsculas ou números.", taken: "Esse endereço já está em uso. Tente outro.",
    most: "Você já é admin do máximo de estúdios que uma pessoa pode ter.", young: "Você precisa ter 18 anos ou mais para isso.",
    person: "Você não pode convidar ninguém com esse nome. Confira a escrita ou peça à pessoa o link dela no ruken.io.", notOwner: "Essa pessoa não pode ser admin agora.", notEditor: "Essa pessoa só pode ver números agora.",
    member: "Essa pessoa já está na equipe.", asked: "Essa pessoa já tem um convite. Falta ela dizer sim.", full: "A equipe está cheia.",
    last: "Primeiro, diga quem assume.", gone: "Isso mudou enquanto você olhava. Carregue a página de novo.", many: "É muita coisa de uma vez. Espere um tempo e tente de novo.",
    failed: "Não deu certo. Confira o Wi-Fi ou os dados móveis e tente de novo.", signedOut: "Você saiu da conta. Entre e tente de novo.",
  },
  cli: {
    ownStudio: "Você está trabalhando no seu próprio estúdio, que não tem equipe. Rode npx @ruken/cli studios para ver os outros.", noStudio: "Você não pode trabalhar em um estúdio com esse nome. Rode npx @ruken/cli studios para ver os seus.",
    noInvite: "Não há convite desse estúdio. Rode npx @ruken/cli invites para ver os seus.", noMember: "Não há ninguém com esse nome na equipe, ou você não pode mudar isso aqui.",
    badRole: "Quem você convida pode ver números ou editar. Torne alguém admin em ruken.io.",
    numbersOnly: "Você só pode ver números neste estúdio. Peça a um admin para mudar algo.", ownerOnly: "Você não pode fazer isso neste estúdio. Peça a um admin.",
  },
} satisfies StudiosWords;
