import type { AppWords } from "./shape.ts";

export const words = {
  locale: "ko",
  openNetwork: "Wi\u2011Fi 설정 열기",
  // The computer app only (site.html#newver, #oldver).
  newer: { title: "새 버전이 나왔어요", line: "ruken.io에서 다운로드한 다음 열어 주세요.", later: "나중에" },
  tooOld: {
    title: "이 버전은 너무 오래됐어요",
    line: "ruken.io에서 새 버전을 다운로드한 다음 열어 주세요. 게임과 계정은 그대로예요.",
  },
  openSite: "ruken.io 열기",
} as const satisfies AppWords;
