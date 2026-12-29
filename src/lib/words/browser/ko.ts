import type { BrowserWords } from "./shape.ts";

export const words = {
  needs: (name: string) => `${name}: 여기서는 실행할 수 없어요`,
  how: "대부분의 컴퓨터에서 최신 Chrome이나 Edge로 실행할 수 있어요. 플레이하려면 거기에서 Ruken을 열어 주세요.",
} satisfies BrowserWords;
