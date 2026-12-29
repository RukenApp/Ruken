import type { BrowserWords } from "./shape.ts";

/** For a game that can't start in this browser. */
export const words = {
  needs: (name: string) => `${name} ne peut pas tourner ici`,
  how: "Il tourne dans la dernière version de Chrome ou d'Edge, sur la plupart des ordinateurs. Ouvre Ruken là pour y jouer.",
} satisfies BrowserWords;
