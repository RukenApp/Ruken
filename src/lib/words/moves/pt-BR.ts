import type { MovesWords } from "./shape.ts";

export const words = {
  locale: "pt-BR",
  title: "Mover um jogo para um estúdio",
  back: "Seus jogos",
  /** The way there, on Your games: from their own, and from a studio. */
  row: "Mover um jogo para um estúdio",
  bring: "Trazer um dos seus jogos para cá",
  line: "Os jogadores mantêm o progresso salvo, e as avaliações e os seguidores continuam. Um jogo que já saiu continua no ar.",
  which: "Qual jogo?",
  where: "Qual estúdio?",
  what: "O que muda",
  changes: {
    owners:
      "Os admins do estúdio podem mudar tudo nele e ler as perguntas que os jogadores mandaram para você. O resto da equipe pode ver os números, e quem pode editar pode mudar a página.",
    page: "A página do jogo diz que foi o estúdio que o fez. Quem segue você continua com você, e o que você escreveu nas conversas do jogo mantém seu nome. As pessoas que você bloqueou não continuam bloqueadas nele.",
    history:
      "O histórico vai junto, então os admins e quem pode editar veem o que mudou e quem mudou. As chaves dos seus próprios jogos param de abri-lo, e as do estúdio podem abrir.",
    github: "Se os arquivos dele vêm do GitHub, conecte o GitHub no estúdio antes de enviar novos.",
  },
  go: "Mover",
  busy: "Movendo",
  ask: (game: string, studio: string) => `Mover ${game} para ${studio}?`,
  askLine: "A partir daí, ele é do estúdio. Você não pode trazê-lo de volta.",
  keep: "Deixar onde está",
  moved: "Movido. O jogo agora está aqui.",
  /** Why a game stays where it is, under its name. */
  stays: {
    waiting: "Estamos analisando agora. Você pode movê-lo quando terminarmos.",
    down: "O Ruken o tirou do ar, então ele não pode ser movido.",
    money: "Ele já ganhou dinheiro, e ainda não podemos mover jogos assim.",
  },
  noGames: "Você não tem jogos próprios para mover.",
  noStudio: "Você precisa de um estúdio primeiro. Crie um e volte aqui.",
  start: "Criar um estúdio",
} satisfies MovesWords;
