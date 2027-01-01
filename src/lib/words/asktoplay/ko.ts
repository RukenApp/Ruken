import type { AskToPlayWords } from "./shape.ts";

export const words = {
  ask: "플레이테스트 신청",
  asked: "플레이테스트를 신청했어요",
  tell: "뽑히면 알려 드릴게요.",
  stop: "신청 취소",
  question: "플레이테스트 신청을 취소할까요?",
  keep: "신청 유지",
  again: (maker: string) => `${maker} 님에게 더 이상 보이지 않아요. 나중에 다시 신청할 수 있어요.`,
  picked: "플레이테스트에 참여하고 있어요",
  free: "Ruken이 정식으로 열릴 때까지 무료예요.",
  early: (maker: string) => `${maker} 님이 뽑았어요. 남들보다 먼저 플레이해 보세요.`,
  leave: "플레이테스트 그만두기",
  leaving: "플레이테스트를 그만둘까요?",
  stay: "계속하기",
  later: (name: string) => `${name} 게임은 출시되면 그때도 플레이할 수 있어요.`,
  declined: "이번에는 안 됐어요",
  other: (maker: string) => `${maker} 님이 다른 플레이테스터를 뽑았어요. 게임이 출시되면 플레이할 수 있어요.`,
  soon: (day: string) => `${day} 출시`,
} satisfies AskToPlayWords;
