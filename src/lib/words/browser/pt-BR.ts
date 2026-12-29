import type { BrowserWords } from "./shape.ts";

export const words = {
  needs: (name: string) => `${name} não roda aqui`,
  how: "Ele roda no Chrome ou no Edge mais recente, na maioria dos computadores. Abra o Ruken lá para jogar.",
} satisfies BrowserWords;
