import type { LockedWords } from "./shape.ts";

export const words = {
  locale: "ko",
  title: "지금 Ruken은 18세 이상만 쓸 수 있어요",
  kept: "계정은 잠겼을 뿐 삭제되지 않았어요. 계정에 있는 것은 모두 그대로 남아 있어요.",
  /** `day` is their 18th birthday. */
  opens: (day: string) => `18세가 되는 ${day}에 저절로 다시 열려요.`,
  download: "내 정보 다운로드",
} satisfies LockedWords;
