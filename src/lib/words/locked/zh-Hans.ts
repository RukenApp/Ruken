import type { LockedWords } from "./shape.ts";

export const words = {
  locale: "zh-Hans",
  title: "Ruken目前只供18岁及以上的人使用",
  kept: "你的账号已锁定，但没有删除。里面的内容都会保留。",
  /** `day` is their 18th birthday. */
  opens: (day: string) => `到${day}你满18岁时，账号会自动恢复使用。`,
  download: "下载我的资料",
} satisfies LockedWords;
