import type { LockedWords } from "./shape.ts";

export const words = {
  locale: "ru",
  title: "Пока Ruken только для тех, кому есть 18",
  kept: "Ваш аккаунт заблокирован, но не удалён. Всё, что в нём есть, остаётся на месте.",
  /** `day` is their 18th birthday. */
  opens: (day: string) => `Он откроется сам ${day}, когда вам исполнится 18.`,
  download: "Скачать мои данные",
} satisfies LockedWords;
