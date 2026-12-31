/** For a game that can't start in this browser, or that can't be controlled here yet. They come only when they are needed, so no other game waits for them. */
export const words = {
  needs: (name: string) => `${name} can't run here`,
  how: "It runs in the newest Chrome or Edge, on most computers. Open Ruken there to play it.",
  pad: (name: string) => `${name} needs a gamepad`,
  connect: "Connect one and press any button on it. The game starts by itself.",
  computer: "Or open Ruken on a computer to play with a keyboard and mouse.",
  anyway: "Play anyway",
};
