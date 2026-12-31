import type { BrowserWords } from "./shape.ts";

export const words = {
  needs: name => `«${name}» здесь не запустится`,
  how: "Она работает в новейших Chrome и Edge на большинстве компьютеров. Чтобы сыграть, откройте Ruken там.",
  pad: name => `Для игры «${name}» нужен геймпад`,
  connect: "Подключите его и нажмите на нём любую кнопку. Игра начнётся сама.",
  computer: "Или откройте Ruken на компьютере, чтобы играть с клавиатурой и мышью.",
  anyway: "Всё равно играть",
} satisfies BrowserWords;
