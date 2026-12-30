import type { AppWords } from "./shape.ts";

export const words = {
  locale: "zh-Hans",
  openNetwork: "打开Wi\u2011Fi设置",
  // The computer app only (site.html#newver, #oldver).
  newer: { title: "有新版本了", line: "从ruken.io下载，然后打开。", later: "以后再说" },
  tooOld: { title: "这个版本太旧了", line: "从ruken.io下载新版本，然后打开。你的游戏和账号都不变。" },
  openSite: "打开ruken.io",
} as const satisfies AppWords;
