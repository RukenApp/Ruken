import type { UsingWords } from "./shape.ts";

export const words: UsingWords = {
  locale: "pt-BR",
  title: "Usar o Ruken como",
  open: name => `${name}. Usar o Ruken com outra conta`,
  you: "Você",
  news: n => (n === 1 ? "1 novidade" : `${n} novidades`),
  start: "Criar um novo estúdio",
  yours: "Seus jogos, saves e ajustes continuam seus, não importa como você use o Ruken.",
  failed: "Não deu certo. Confira seu Wi-Fi ou seus dados e tente de novo.",
  gone: "Você não pode mais usar o Ruken como esse estúdio.",
  changed: {
    title: "Esta página está desatualizada",
    line: "A conta com que você usa o Ruken mudou depois que você abriu a página, então nada foi salvo.",
    go: "Carregar de novo",
  },
  team: "Só os admins e quem pode editar veem isto.",
  followBack: "Seguir de volta",
  level: {
    owner: studio => `Tudo: a equipe, os preços, a página e o nome, e usar o Ruken como ${studio}.`,
    edit: studio =>
      `Usa o Ruken como ${studio}: seguir, curtir, salvar e ler a caixa de entrada. As mudanças nos jogos esperam o sim de um admin.`,
    numbers: studio => `Vê os números. Não pode usar o Ruken como ${studio}.`,
  },
  did: {
    title: "O que a equipe fez",
    way: "Quem seguiu, curtiu, salvou e mudou o quê",
    today: "Hoje",
    yesterday: "Ontem",
    left: "Alguém que saiu da equipe",
    follow: (who, whom) => `${who ?? "Você"} começou a seguir ${whom}`,
    unfollow: (who, whom) => `${who ?? "Você"} deixou de seguir ${whom}`,
    like: (who, game) => `${who ?? "Você"} curtiu ${game}`,
    unlike: (who, game) => `${who ?? "Você"} descurtiu ${game}`,
    save: (who, game) => `${who ?? "Você"} salvou ${game}`,
    unsave: (who, game) => `${who ?? "Você"} tirou ${game} dos salvos`,
    as: studio => `como ${studio}`,
    only: studio => `Só os admins e quem pode editar veem isto. As outras pessoas só veem ${studio}.`,
    empty: "Nada ainda",
    emptyLine: "O que a equipe segue, curte, salva e muda aparece aqui.",
  },
};
