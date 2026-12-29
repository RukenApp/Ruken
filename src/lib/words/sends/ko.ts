import type { SendWords } from "./shape.ts";

export const words = {
  yourTurn: {
    sentBy: "보낸 친구:",
    unseenLabel: "내 차례, 새 게임 있음",
    empty: { title: "아직 받은 게임이 없어요", line: "친구가 게임을 보내면 여기에 표시돼요." },
    end: { title: "친구가 보낸 게임은 여기까지예요", line: "친구들이 보낸 게임을 모두 봤어요." },
    back: "최신 피드로 돌아가기",
    remove: "빼기",
    removeLabel: "내 차례에서 빼기",
    removed: "내 차례에서 뺐어요",
  },
  pick: "친구를 한 명 이상 골라 주세요. 친구의 ‘내 차례’에 표시돼요.",
  full: "한 번에 친구 50명까지 보낼 수 있어요.",
  undoing: "되돌리는 중",
  loadingFailed: "친구 목록을 불러오지 못했어요.",
  queued: "연결을 기다리는 중이에요.",
} satisfies SendWords;
