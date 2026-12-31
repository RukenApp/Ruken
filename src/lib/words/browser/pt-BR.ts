import type { BrowserWords } from "./shape.ts";

export const words = {
  needs: (name: string) => `${name} não roda aqui`,
  how: "Ele roda no Chrome ou no Edge mais recente, na maioria dos computadores. Abra o Ruken lá para jogar.",
  pad: (name: string) => `${name} precisa de um controle`,
  connect: "Conecte um e aperte qualquer botão nele. O jogo começa sozinho.",
  computer: "Ou abra o Ruken em um computador para jogar com teclado e mouse.",
  anyway: "Jogar mesmo assim",
} satisfies BrowserWords;
