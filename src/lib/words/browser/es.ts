import type { BrowserWords } from "./shape.ts";

/** For a game that can't start in this browser. They come only when they are needed, so no other game waits for them. */
export const words = {
  needs: (name: string) => `${name} no funciona aquí`,
  how: "Funciona en la versión más nueva de Chrome o Edge, en la mayoría de las computadoras. Abre Ruken ahí para jugarlo.",
} satisfies BrowserWords;
