import type { TryWords } from "./shape.ts";

export const words = {
  title: "Experimente antes",
  back: (game: string) => `Voltar a ${game}`,
  lede: (game: string) => `Jogue ${game} exatamente como os jogadores vão jogar, em qualquer celular ou computador.`,
  team: "Só você e seus testadores podem abrir este link.",
  you: "Só você pode abrir este link.",
  /** The same two for a studio's game. */
  owners: {
    team: "Só você, os outros admins e seus testadores podem abrir este link.",
    you: "Só você e os outros admins podem abrir este link.",
  },
  days: "Funciona por 7 dias.",
  stopped: "Este link parou de funcionar",
  renew: "Os links para experimentar funcionam por 7 dias. Crie um novo para compartilhar.",
  make: "Criar um link novo",
  failed: "Não deu certo. Tente de novo.",
  copy: "Copiar",
  play: "Jogar aqui",
  point: "Aponte a câmera do celular para cá",
  opens: "O jogo abre no seu celular.",
  code: (game: string) => `QR code que abre ${game} no seu celular`,
  /** The bar under the game. */
  bar: "Isto é só para experimentar. O que você ganha ou compra aqui não fica guardado.",
  /** The way there from Check it, then send, and from a game's home. */
  phone: "Experimentar no celular",
  hint: "Jogue em um celular antes que os jogadores possam",
  only: "Por enquanto, só testadores podem jogar",
  soon: (game: string) => `${game} ainda não saiu.`,
  ask: (maker: string) => `Você pode pedir a ${maker} para testar o jogo.`,
  /** Under Made with, where a game's files are chosen. */
  guide: "Guia rápido",
  askUs: "Está em dúvida? Pergunte a nós",
  asking: "Pedir para testar",
  see: "Ver o jogo",
  old: "Os links para experimentar funcionam por 7 dias. Peça um novo a quem mandou este.",
  find: "Encontrar um jogo",
} satisfies TryWords;
