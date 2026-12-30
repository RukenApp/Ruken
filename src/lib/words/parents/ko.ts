import type { ParentsWords } from "./shape.ts";

export const words = {
  from: " · 보내 드린 링크",
  ask: (name: string) => `${name} 님의 게임 취향을 Ruken이 파악해도 될까요?`,
  about: (name: string, age: number | null) =>
    `${age === null ? "" : `${age}세 `}${name} 님이 동의를 요청했어요. Ruken은 짧은 게임 클립을 보고 브라우저에서 작은 게임을 즐기는 곳이에요.`,
  ifYes: "동의하면",
  ifNo: "동의하지 않으면",
  learn: (name: string) => `Ruken이 ${name} 님의 게임 취향을 파악해서 비슷한 게임을 더 보여 줘요.`,
  same: (name: string) => `${name} 님은 그대로 보고 플레이할 수 있어요. 다른 사람들과 똑같은 게임이 보여요.`,
  note: "동의한 뒤에도 같은 링크에서 동의를 취소할 수 있어요.",
  yes: "네, 괜찮아요",
  no: "아니요",
  said: (date: string) => `${date}에 동의했어요.`,
  change: "동의 취소하기",
  thanksYes: "고마워요, 동의했어요",
  thanksNo: "고마워요, 동의하지 않았어요",
  yesDone: (name: string) =>
    `이제 Ruken이 ${name} 님의 게임 취향을 파악할 수 있어요. 이 페이지는 닫아도 돼요. 답을 바꾸려면 같은 링크를 다시 여세요.`,
  held: "동의를 저장했어요. 이 페이지는 닫아도 돼요. 답을 바꾸려면 같은 링크를 다시 여세요.",
  noDone: (name: string) =>
    `${name} 님은 그대로 보고 플레이할 수 있고, 다른 사람들과 똑같은 게임이 보여요. 이 페이지는 닫아도 돼요.`,
  gone: "더 이상 쓸 수 없는 링크예요",
  ended: "자녀가 새 링크를 보냈거나, 계정을 삭제했거나, 18세가 됐을 수 있어요. 이 페이지는 닫아도 돼요.",
  failed: "처리되지 않았어요. Wi-Fi나 데이터를 확인하고 다시 시도해 주세요.",
} satisfies ParentsWords;
