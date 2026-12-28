/** For a game that can't start in this browser. They come only when they are needed, so no other game waits for them. */
export const words = {
  needs: (name: string) => `${name} can't run here`,
  how: "It runs in the newest Chrome or Edge, on most computers. Open Ruken there to play it.",
};
