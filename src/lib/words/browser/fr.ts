import type { BrowserWords } from "./shape.ts";

/** For a game that can't start in this browser, or that can't be controlled here yet. */
export const words = {
  needs: (name: string) => `${name} ne peut pas tourner ici`,
  how: "Il tourne dans la dernière version de Chrome ou d'Edge, sur la plupart des ordinateurs. Ouvre Ruken là pour y jouer.",
  pad: (name: string) => `Il faut une manette pour ${name}`,
  connect: "Connecte-en une et appuie sur n'importe quel bouton. Le jeu démarre tout seul.",
  computer: "Ou ouvre Ruken sur un ordinateur pour jouer au clavier et à la souris.",
  anyway: "Jouer quand même",
} satisfies BrowserWords;
