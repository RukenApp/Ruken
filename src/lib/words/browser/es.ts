import type { BrowserWords } from "./shape.ts";

/** For a game that can't start in this browser, or that can't be controlled here yet. They come only when they are needed, so no other game waits for them. */
export const words = {
  needs: (name: string) => `${name} no funciona aquí`,
  how: "Funciona en la versión más nueva de Chrome o Edge, en la mayoría de las computadoras. Abre Ruken ahí para jugarlo.",
  pad: (name: string) => `${name} necesita un control`,
  connect: "Conecta uno y presiona cualquier botón. El juego empieza solo.",
  computer: "O abre Ruken en una computadora para jugar con teclado y mouse.",
  anyway: "Jugar de todos modos",
} satisfies BrowserWords;
