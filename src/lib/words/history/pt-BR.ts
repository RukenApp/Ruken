import { countsIn } from "../counts.ts";
import { agoIn } from "../relative-time.ts";
import type { HistoryWords } from "./shape.ts";

const n = countsIn("pt-BR");
/** "o nome" after "em": "no nome". */
const inThe = (thing: string) => (/^(?:os?|as?) /.test(thing) ? `n${thing}` : `em ${thing}`);
const anExtra = (name: string) => name || "um extra";

export const words = {
  locale: "pt-BR",
  ago: agoIn("pt-BR", "agora mesmo"),
  /** The studio's own page, with its rooms beside Your games. */
  rooms: {
    back: "Seus jogos",
    studio: (people: number, games: number) =>
      `Seu estúdio · ${people === 1 ? "só você" : n(people, { one: "# pessoa", other: "# pessoas" })} · ${n(games, { one: "# jogo", other: "# jogos" })}`,
    tile: "Seu estúdio",
    tileLine: "equipe, assistentes e histórico",
    tileOwner: "nome, equipe, assistentes e histórico",
    tileOwn: "nome, assistentes de IA, chaves e histórico",
    team: "Equipe",
    start: "Só você · comece um estúdio com uma equipe",
    asked: (names: string, count: number) =>
      count ? `${names} · ${n(count, { one: "# convite pendente", other: "# convites pendentes" })}` : names,
    page: "Nome, endereço e página",
    helpers: "Assistentes de IA e chaves",
    keys: (count: number) => (count === 0 ? "Nenhuma chave ainda" : n(count, { one: "# chave", other: "# chaves" })),
    github: "versões do GitHub",
    history: "Histórico",
    historyLine: "O que mudou e quem mudou",
  },
  page: {
    title: "Histórico",
    lede: "O que qualquer pessoa mudou nos seus jogos, do mais novo ao mais antigo. Um admin pode desfazer a maioria das mudanças.",
    ledeOwn: "O que mudou nos seus jogos, do mais novo ao mais antigo. Você pode desfazer a maioria das mudanças.",
    kept: "Guardamos cada mudança por um ano. Os idiomas e as versões que os jogadores escolhem ainda não entram aqui.",
    empty: "Nenhuma mudança ainda",
    emptyLine: "O que você ou sua equipe mudar aparece aqui.",
    emptyOwn: "O que você mudar aparece aqui.",
    see: "Ver",
    undo: "Desfazer",
    undone: "Desfeito",
    more: "Mostrar mais",
    moreFailed: "Não carregou. Confira o Wi-Fi ou os dados móveis e tente de novo.",
    seeOf: (title: string) => `Ver: ${title}`,
    undoOf: (title: string) => `Desfazer: ${title}`,
  },
  /** `who` is a name or "Você", and `what` is what they did. */
  who: {
    you: "Você",
    left: "Alguém que saiu da equipe",
    yours: "Seu assistente de IA",
    of: (name: string) => `O assistente de IA de ${name}`,
    using: (key: string) => `com a chave "${key}"`,
    github: "GitHub",
  },
  /** Each with its article, as they go into a sentence: "mudou o nome de Moss Runner", "a mudança de Leo no nome". */
  parts: {
    name: "o nome",
    one_line: "a frase",
    about: "o texto sobre o jogo",
    kind: "o tipo de jogo",
    facts: "o que é bom saber",
    other_websites: "os sites",
    files: "os arquivos do jogo",
    age_rating: "a classificação etária",
    release: "o dia do lançamento",
    page_look: "as cores da página",
    banner: "o banner",
    clips: "os clipes",
    pictures: "as imagens",
  },
  did: {
    part: (game: string, part: string) => `mudou ${part} em ${game}`,
    noBanner: (game: string) => `tirou o banner da página de ${game}`,
    news: {
      added: (title: string) => `escreveu a atualização "${title}"`,
      changed: (title: string) => `mudou a atualização "${title}"`,
      gone: (title: string) => `excluiu a atualização "${title}"`,
    },
    extra: {
      added: (name: string) => `colocou ${anExtra(name)} na loja`,
      changed: (name: string) => `mudou ${anExtra(name)}`,
      price: (name: string) => `mudou o preço de ${anExtra(name)}`,
      gone: (name: string) => `excluiu ${anExtra(name)}`,
      off: (name: string) => `tirou ${name} da loja`,
      on: (name: string) => `colocou ${name} de volta na loja`,
    },
    award: {
      added: (name: string) => `adicionou a conquista "${name}"`,
      changed: (name: string) => `mudou a conquista "${name}"`,
      gone: (name: string) => `excluiu a conquista "${name}"`,
      off: (name: string) => `aposentou a conquista "${name}"`,
    },
    sent: (version: string | null, game: string) =>
      version ? `enviou a versão ${version} de ${game}` : `enviou ${game} para análise`,
    used: (version: string, back: boolean) => `${back ? "voltou" : "avançou"} para a versão ${version}`,
    state: {
      draft: (game: string) => `adicionou ${game}`,
      taken_off: (game: string) => `tirou ${game} do Ruken`,
      live: (game: string) => `colocou ${game} de volta no Ruken`,
      thrown_away: (game: string) => `excluiu ${game}`,
    },
    joined: "entrou na equipe",
    undid: (whose: string, what: string) => `desfez ${whose} ${what}`,
    yourOwn: "a sua mudança",
    their: (name: string) => `a mudança de ${name}`,
    nobodys: "a mudança",
    /** What was undone, after whose change it was: "a mudança de Leo no nome". */
    change: {
      extra: (name: string) => `em ${anExtra(name)}`,
      price: (name: string) => `no preço de ${anExtra(name)}`,
      award: (name: string) => `em "${name}"`,
      news: (title: string) => `em "${title}"`,
      part: inThe,
    },
  },
  line: {
    ok: (who: string) => (who === "Você" ? "você disse sim" : `${who} disse sim`),
    checked: "analisado pelo Ruken",
    waits: "os jogadores ainda não têm",
    role: (role: string) => role,
    team: "mude isto em Equipe",
    arrow: (before: string, after: string) => `${before} → ${after}`,
  },
  seen: {
    before: "antes",
    after: "depois",
    empty: "Nada ainda",
    gone: "Excluído",
    done: "Pronto",
    game: "Jogo",
    inStore: "Na loja",
    outOfStore: "Fora da loja",
    title: (change: string) => change[0]!.toUpperCase() + change.slice(1),
    name: "Nome",
    words: "O que diz",
    price: "Preço",
    lastDay: "Último dia",
    how: "Como ganhar",
    secret: "Secreta",
    yes: "Sim",
    no: "Não",
    update: "Atualização",
    colours: "Cores e fonte do título",
    own: "As cores do Ruken",
  },
  undo: {
    ask: (change: string) => `Desfazer ${change}?`,
    now: "O que havia antes aparece para os jogadores na hora. Voltar atrás não precisa de análise. Sua equipe vê isso no Histórico.",
    nowOwn: "O que havia antes aparece para os jogadores na hora. Voltar atrás não precisa de análise.",
    unsent: "Os jogadores nunca receberam esta mudança, então nada muda para eles.",
    check:
      "O que havia antes fica guardado no jogo até você enviar para análise. Até lá, os jogadores ficam com o que têm.",
    yes: "Desfazer",
    keep: "Manter",
    busy: "Desfazendo",
    failed: "Não deu para desfazer. Confira o Wi-Fi ou os dados móveis e tente de novo.",
    done: "Voltou a ser como era.",
    waits: "Voltou a ser como era. Envie para análise pela tela do próprio jogo.",
  },
  wrong: {
    newer:
      "Isto mudou de novo depois, então não dá para desfazer daqui. Desfaça primeiro a mudança mais nova ou mude no jogo.",
    sendYourself:
      "Esta chave pode mudar seus jogos, mas não enviá-los para análise. Veja as novidades no Estúdio e envie de lá.",
    many: "Espere um minuto e tente de novo.",
    closed: "Não encontramos isso.",
  },
  cli: {
    row: (id: number | null, title: string, line: string, undo: boolean) =>
      `${id === null ? "" : `#${id} `}${title}\n    ${line}${undo ? " · dá para desfazer" : ""}`,
    none: "Nenhuma mudança ainda.",
    undone: "Voltou a ser como era. Se os jogadores já tinham a mudança, envie o jogo para análise.",
  },
} satisfies HistoryWords;
