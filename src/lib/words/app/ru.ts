import type { AppWords } from "./shape.ts";

export const words = {
  locale: "ru",
  openNetwork: "Открыть настройки Wi\u2011Fi",
  // The computer app only (site.html#newver, #oldver).
  newer: { title: "Вышла новая версия", line: "Скачайте её с ruken.io и откройте.", later: "Не сейчас" },
  tooOld: {
    title: "Эта версия слишком старая",
    line: "Скачайте новую с ruken.io и откройте. Ваши игры и аккаунт останутся прежними.",
  },
  openSite: "Открыть ruken.io",
} as const satisfies AppWords;
