import type { PlayerNewsWords } from "./shape.ts";

export const words = {
  locale: "ru",
  title: "Наши письма",
  line: (email: string) => `Выберите, что присылать на ${email}. Письма об аккаунте приходят всегда.`,
  kinds: {
    playtest: { title: "Тесты", line: "Когда вам открывают доступ" },
    wishlist: { title: "Ваш список желаний", line: "Когда выходит игра из него" },
  },
  failed: "Не сохранилось. Проверьте Wi‑Fi или мобильный интернет и попробуйте ещё раз.",
  count: (on: number) => (on === 0 ? "Выключено" : `Включено ${on}`),
  mail: {
    subject: "Новости о ваших играх на Ruken",
    playtest: (game: string) => `Вы участвуете в тесте ${game}`,
    wishlist: (game: string) => `Вышла ${game} из вашего списка желаний`,
    hello: "Вот что нового.",
    change: "Выбрать, что присылать вам на почту:",
    open: (game: string) => `Открыть ${game}`,
    pick: "Выбрать, что присылать вам на почту",
  },
} satisfies PlayerNewsWords;
