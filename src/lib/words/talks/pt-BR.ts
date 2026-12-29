import { countsIn } from "../counts.ts";
import { agoIn } from "../relative-time.ts";
import type { TalkWords } from "./shape.ts";

const n = countsIn("pt-BR");

export const words = {
  title: "Converse sobre o jogo", start: "Começar uma conversa", all: (count: number) => n(count, { one: "Ver # conversa", other: "Ver as # conversas" }),
  count: (count: number) => n(count, { one: "# conversa", other: "# conversas" }),
  sortLabel: "Ordenar conversas", stop: "Parar",
  empty: "Nenhuma conversa ainda", tip: "Faça uma pergunta ou dê uma dica.",
  sorts: { busy: "Movimentadas", newest: "Mais recentes", maker: "Do autor" },
  maker: "Autor", pinned: "Fixada", closed: "Encerrada pelo autor",
  closedBy: (name: string) => `${name} encerrou esta conversa. Sem novas respostas.`,
  players: (game: string) => `Quem joga ${game} pode responder aqui.`,
  replies: (count: number) => n(count, { one: "# resposta", other: "# respostas" }),
  replying: (name: string) => `Respondendo a ${name}`,
  more: (count: number, name: string) => n(count, { one: `Mostrar mais # resposta a ${name}`, other: `Mostrar mais # respostas a ${name}` }),
  started: (when: string) => `começou ${when}`, last: (when: string) => `última resposta ${when}`,
  signIn: "Entre para responder", reply: "Responder", change: "Mudar", changed: "· alterada", remove: "Excluir",
  name: "Dê um nome à sua conversa", missing: "Primeiro, dê um nome à sua conversa.", body: "Conte mais",
  bodyPlaceholder: "Faça uma pergunta, dê uma dica ou conte um momento engraçado.", bodyHint: "Seja gentil. Outras pessoas vão ler isto.",
  post: "Publicar", posting: "Publicando", failed: "Não deu para publicar. Tente de novo.",
  posted: "Sua conversa está no ar", deleted: "Sua conversa foi excluída", hidden: "O Ruken tirou isto do ar.",
  question: "Sobre o que é?", postTalk: "Publicar minha conversa", gone: "Esta conversa não existe mais.", none: "Nenhuma resposta ainda",
  edit: "Mudar sua conversa", save: "Salvar alterações", cancel: "Cancelar", signStart: "Entre para começar uma conversa",
  playFirst: (game: string) => `Jogue ${game} primeiro para começar uma conversa.`,
  write: "Escreva uma resposta", changing: "Mudando sua resposta", send: "Publicar resposta", share: "Compartilhar",
  actionFailed: "Não deu certo. Tente de novo.",
  ago: agoIn("pt-BR", "agora mesmo"),
} satisfies TalkWords;
