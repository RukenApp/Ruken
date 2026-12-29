import type { BrowserWords } from "./shape.ts";

/** For a game that can't start in this browser. */
export const words = {
  needs: (name: string) => `《${name}》无法在这里运行`,
  how: "它可以在大多数电脑上最新版的Chrome或Edge里运行。请用它们打开Ruken来玩。",
} satisfies BrowserWords;
