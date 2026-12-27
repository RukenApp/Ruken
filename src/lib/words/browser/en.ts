/** For a game that can't start in this browser. They come only when they are needed, so no other game waits for them. */
export const words = {
  needs: (name: string) => `${name} needs Chrome or Edge`,
  how: "This browser can't run it yet. Open Ruken in the newest Chrome or Edge on a computer.",
};
