import type { ActionWords } from "./shape.ts";

export const words = {
  taste: {
    title: "Ver mais ou menos jogos assim?",
    genre: "O tipo",
    mood: "O clima",
    stopLine: "Ele não vai aparecer de novo no seu feed.",
    gone: "Você não vai ver este jogo no seu feed de novo.",
    game: "Este jogo",
    maker: "O autor",
    more: "Mais",
    less: "Menos",
    report: "Denunciar este jogo",
    stop: "Parar de me mostrar este jogo",
    notLearning: "Seu feed não está aprendendo agora.",
  },
  followed: {
    empty: { title: "Nenhum autor ainda", line: "Siga um autor e os jogos dele aparecem aqui." },
    end: { title: "Isso é tudo dos seus autores", line: "Você já viu todos os jogos dos autores que segue." },
    back: "Voltar para Novidades",
  },
  unfollowed: (name: string) => `Você deixou de seguir ${name}`,
  /** After a press made as a studio. */
  as: {
    like: (name: string) => `Curtido como ${name}`,
    save: (name: string) => `Salvo como ${name}`,
    follow: (name: string) => `Seguindo como ${name}`,
  },
  wishlist: (game: string) => `Vamos avisar quando ${game} sair`,
  removed: "Saiu da sua lista de desejos",
  updates: (game: string) => `As atualizações de ${game} vão chegar na sua caixa de entrada`,
  stopped: (game: string) => `Sem mais atualizações de ${game}`,
  lookAgain: {
    asked: "Vamos olhar de novo e avisar na sua caixa de entrada.",
    kept: "Olhamos de novo. Nossa decisão continua a mesma.",
    later: "Você já pediu nova análise vezes demais hoje. Tente de novo amanhã.",
    gone: "Isto mudou enquanto você escrevia. Abra esta página de novo para ver como está agora.",
  },
  failed: "Não salvou",
} satisfies ActionWords;
