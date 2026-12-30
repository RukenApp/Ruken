import type { SendWords } from "./shape.ts";

export const words = {
  yourTurn: {
    sentBy: "Enviado por",
    unseenLabel: "Sua vez, novo",
    empty: {
      title: "Ninguém mandou nada para você ainda",
      line: "Quando um amigo mandar um jogo para você, ele aparece aqui.",
    },
    end: {
      title: "Isso é tudo o que seus amigos mandaram",
      line: "Você já viu todos os jogos que seus amigos mandaram.",
    },
    back: "Voltar para Novidades",
    remove: "Remover",
    removeLabel: "Remover de Sua vez",
    removed: "Removido de Sua vez",
  },
  pick: "Escolha um ou mais amigos. Eles vão ver em Sua vez.",
  full: "Você pode enviar para até 50 amigos de cada vez.",
  undoing: "Desfazendo",
  loadingFailed: "Seus amigos não carregaram.",
  queued: "Esperando a conexão.",
} satisfies SendWords;
