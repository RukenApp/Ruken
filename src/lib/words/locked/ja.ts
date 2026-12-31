import type { LockedWords } from "./shape.ts";

export const words = {
  locale: "ja",
  title: "Rukenは現在、18歳以上限定です",
  kept: "アカウントはロックされていますが、削除されていません。中身はすべてそのまま残ります。",
  /** `day` is their 18th birthday. */
  opens: (day: string) => `18歳になる${day}に、自動的にまた使えるようになります。`,
  download: "自分の情報をダウンロード",
} satisfies LockedWords;
