import type { BrowserWords } from "./shape.ts";

/** For a game that can't start in this browser, or that can't be controlled here yet. */
export const words = {
  needs: (name: string) => `《${name}》无法在这里运行`,
  how: "它可以在大多数电脑上最新版的Chrome或Edge里运行。请用它们打开Ruken来玩。",
  pad: (name: string) => `《${name}》需要手柄`,
  connect: "连接手柄，然后按任意按键。游戏会自动开始。",
  computer: "也可以在电脑上打开Ruken，用键盘和鼠标玩。",
  anyway: "仍然开始玩",
} satisfies BrowserWords;
