import type { ActionWords } from "./shape.ts";

export const words = {
  taste: {
    title: "이런 게임을 더 볼까요, 덜 볼까요?",
    genre: "종류",
    mood: "분위기",
    stopLine: "피드에 다시 나오지 않아요.",
    gone: "이 게임은 피드에 다시 나오지 않아요.",
    game: "이 게임",
    maker: "제작자",
    more: "더 보기",
    less: "덜 보기",
    report: "이 게임 신고하기",
    stop: "이 게임 그만 보기",
    notLearning: "지금은 피드가 취향을 파악하지 않아요.",
  },
  followed: {
    empty: { title: "아직 팔로우한 제작자가 없어요", line: "제작자를 팔로우하면 그 게임이 여기에 표시돼요." },
    end: { title: "팔로우한 제작자의 게임은 여기까지예요", line: "팔로우한 제작자의 게임을 모두 봤어요." },
    back: "최신 피드로 돌아가기",
  },
  unfollowed: (name: string) => `${name} 님을 언팔로우했어요`,
  /** After a press made as a studio. */
  as: {
    like: (name: string) => `${name} 계정으로 좋아요를 눌렀어요`,
    save: (name: string) => `${name} 계정으로 저장했어요`,
    follow: (name: string) => `${name} 계정으로 팔로우했어요`,
  },
  wishlist: (game: string) => `${game} 게임이 출시되면 알려 드릴게요`,
  removed: "위시리스트에서 뺐어요",
  updates: (game: string) => `${game} 소식을 알림함으로 보내 드려요`,
  stopped: (game: string) => `이제 ${game} 소식을 받지 않아요`,
  lookAgain: {
    asked: "다시 살펴볼게요. 알림함으로 알려 드릴게요.",
    kept: "다시 살펴봤어요. 결정은 그대로예요.",
    later: "오늘은 재검토를 너무 많이 요청했어요. 내일 다시 시도해 주세요.",
    gone: "쓰는 동안 내용이 바뀌었어요. 페이지를 다시 열어 지금 상태를 확인해 주세요.",
  },
  failed: "저장하지 못했어요",
} satisfies ActionWords;
