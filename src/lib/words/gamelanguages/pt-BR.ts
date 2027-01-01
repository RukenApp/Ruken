import { countsIn } from "../counts.ts";
import type { LanguagesWords } from "./shape.ts";

// A language is always named as it calls itself: Français.
const n = countsIn("pt-BR");
const lines = (count: number) => n(count, { one: "# linha", other: "# linhas" });

export const words = {
  locale: "pt-BR",
  title: "Idiomas",
  lede: "Adicione um idioma para escrever sua página com suas próprias palavras.",
  add: "Adicionar um idioma",
  english: { name: "Inglês", line: "Seu texto · a página e a loja", pill: "Original" },
  foot: {
    ai: "As traduções da IA só aparecem depois que você confere. Cada mudança é analisada como qualquer outra.",
    own: "Os jogadores veem um idioma depois que nós o analisamos. Cada mudança é analisada como qualquer outra.",
  },
  tile: (on: number, all: number) => (all === 1 ? "Sua página em mais idiomas" : `Página em ${on} de ${all} idiomas`),
  failed: "Seus idiomas não carregaram",
  connection: "Confira o Wi-Fi ou os dados móveis e tente de novo.",
  gameOff: "Seu jogo está fora do Ruken, então ninguém pode analisar isto. Primeiro, coloque o jogo de volta.",
  state: { draft: "Falta terminar", waiting: "Aguardando análise", sent_back: "Devolvido", live: "Na página" },
  row: {
    done: "Tudo pronto · conferido por você",
    translating: "Nossa IA está traduzindo sua página…",
    look: "Conferir",
    write: "Escrever",
    ai: (count: number) => `Traduzido por IA · ${lines(count)} para você conferir`,
    blank: (count: number) => `${lines(count)} para você escrever`,
    aiFailed: (count: number) => `Nossa IA não terminou · ${lines(count)} para você escrever`,
    fresh: (count: number) =>
      n(count, {
        one: "# linha nova ainda não está neste idioma",
        other: "# linhas novas ainda não estão neste idioma",
      }),
    seen: "Tudo conferido por você",
    send: "Tudo conferido por você · envie para análise",
    back: "Leia o motivo e envie de novo",
  },
  card: {
    find: "Buscar um idioma",
    none: "Nenhum idioma com esse nome. Tente outro.",
    line: {
      ai: "Nossa IA traduz sua página. Você confere antes que os jogadores vejam.",
      own: "Você escreve cada linha. Nós analisamos antes que os jogadores vejam.",
    },
    yes: (name: string) => `Adicionar ${name}`,
    pick: "Adicionar um idioma",
    busy: "Adicionando",
  },
  look: {
    title: { ai: (name: string) => `Conferir ${name}`, own: (name: string) => `Escrever ${name}` },
    ai: (done: number, all: number) =>
      `Nossa IA escreveu isto. Corrija o que soar errado. ${done} de ${all} conferidas.`,
    own: (done: number, all: number) =>
      `Diga cada linha do jeito que os jogadores do seu jogo diriam. ${done} de ${all} prontas.`,
    live: (all: number) =>
      `Na sua página. ${n(all, { one: "A # linha foi conferida", other: "Todas as # linhas foram conferidas" })} por você.`,
    liveNew: (count: number) =>
      `Na sua página. ${n(count, { one: "# linha nova ainda não está nele, então os jogadores leem essa", other: "# linhas novas ainda não estão nele, então os jogadores leem essas" })} em inglês.`,
    waiting: "Aguardando análise. Avisamos na sua caixa de entrada do Estúdio quando terminar.",
    right: "Está certo",
    change: "Mudar",
    write: "Escrever",
    wrote: "Escrito por você",
    nothing: "Nada ainda",
    save: "Salvar",
    cancel: "Cancelar",
    saving: "Salvando",
    says: (name: string, line: string) => `${name}: ${line}`,
    left: (count: number) => n(count, { one: "Falta conferir # linha", other: "Falta conferir # linhas" }),
    leftOwn: (count: number) => n(count, { one: "Falta escrever # linha", other: "Falta escrever # linhas" }),
    send: "Enviar para análise",
    sending: "Enviando",
    sent: (name: string) => `Enviado. Os jogadores veem ${name} depois da nossa análise.`,
    asked: "Aguardando a aprovação de um admin da equipe. Você ainda pode mudar.",
    again: "Pedir o resto à nossa IA",
    aiFailed: "Nossa IA não terminou. Escreva as linhas que faltam ou peça a ela de novo.",
    why: "Por que devolvemos",
  },
  off: {
    ask: (name: string) => `Tirar ${name} da sua página?`,
    button: (name: string) => `Tirar ${name} da sua página`,
    line: (name: string) =>
      `Os jogadores que usam ${name} veem sua página em inglês. O que você escreveu fica aqui, então você pode colocar de volta quando quiser.`,
    yes: "Tirar",
    keep: "Manter",
    busy: "Tirando",
    done: (name: string) => `${name} saiu da sua página`,
  },
  remove: {
    button: "Excluir este idioma",
    change: "Excluir sua mudança",
    line: "Não dá para recuperar o que você escreveu.",
    keep: "Manter",
  },
  wrong: {
    missing: "Seu jogo ainda não está nesse idioma.",
    pick: "Escolha um idioma da lista.",
    twice: (name: string) => `Seu jogo já tem ${name}.`,
    nothing: "Seu jogo ainda não diz nada para traduzir. Primeiro, diga do que ele trata.",
    words: "Escreva só com letras comuns.",
    empty: "Primeiro, escreva esta linha.",
    long: (most: number) => `Use no máximo ${most} caracteres.`,
    changed: "Isto mudou enquanto você estava aqui. Carregue a página de novo.",
    nothingToSend: "Não há mudança para enviar. Mude algo primeiro.",
    left: (count: number) => n(count, { one: "Falta conferir # linha.", other: "Falta conferir # linhas." }),
    notSent: "Primeiro, envie seu jogo para análise.",
    often: "Nossa IA traduziu muito para este jogo hoje. Escreva as linhas por conta própria ou tente de novo amanhã.",
    noAi: "Nossa IA ainda não traduz. Escreva as linhas por conta própria.",
    notOn: "Esse idioma não está na sua página.",
    onlyTakeOff: "Não há mudança para excluir. Em vez disso, tire o idioma da sua página.",
    failed: "Não deu certo. Tente de novo.",
    gameOff: "Seu jogo está fora do Ruken. Primeiro, coloque-o de volta.",
  },
  // The check by a person at Ruken.
  check: {
    english: "Inglês",
    now: "O que os jogadores leem agora",
    ask: (name: string) => `Leia cada linha ao lado do inglês. O texto em ${name} diz o mesmo, sem nada grosseiro?`,
    count: (count: number) => n(count, { one: "# linha para analisar", other: "# linhas para analisar" }),
  },
} satisfies LanguagesWords;
