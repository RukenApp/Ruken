import type { BrowserWords } from "./shape.ts";

export const words = {
  needs: (name: string) => `${name}: 여기서는 실행할 수 없어요`,
  how: "대부분의 컴퓨터에서 최신 Chrome이나 Edge로 실행할 수 있어요. 플레이하려면 거기에서 Ruken을 열어 주세요.",
  pad: (name: string) => `${name}: 게임패드가 필요해요`,
  connect: "게임패드를 연결하고 아무 버튼이나 눌러 주세요. 게임이 저절로 시작돼요.",
  computer: "컴퓨터에서 Ruken을 열면 키보드와 마우스로도 플레이할 수 있어요.",
  anyway: "그래도 플레이하기",
} satisfies BrowserWords;
