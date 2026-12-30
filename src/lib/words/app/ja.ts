import type { AppWords } from "./shape.ts";

export const words = {
  locale: "ja",
  openNetwork: "Wi\u2011Fi設定を開く",
  // The computer app only (site.html#newver, #oldver).
  newer: {
    title: "新しいバージョンがあります",
    line: "ruken.ioからダウンロードして開いてください。",
    later: "今はしない",
  },
  tooOld: {
    title: "このバージョンは古すぎます",
    line: "ruken.ioから新しいバージョンをダウンロードして開いてください。ゲームもアカウントもそのままです。",
  },
  openSite: "ruken.ioを開く",
} as const satisfies AppWords;
