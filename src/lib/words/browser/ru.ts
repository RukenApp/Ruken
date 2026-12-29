import type { BrowserWords } from "./shape.ts";

export const words = {
  needs: (name) => `«${name}» здесь не запустится`,
  how: "Она работает в новейших Chrome и Edge на большинстве компьютеров. Чтобы сыграть, откройте Ruken там.",
} satisfies BrowserWords;
