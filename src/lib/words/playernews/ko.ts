import type { PlayerNewsWords } from "./shape.ts";

export const words = {
  locale: "ko",
  title: "이메일 알림",
  line: (email: string) => `${email} 주소로 받을 소식을 골라 주세요. 계정 관련 이메일은 항상 보내요.`,
  kinds: {
    playtest: { title: "플레이테스트", line: "참여하게 됐을 때" },
    wishlist: { title: "내 위시리스트", line: "위시리스트에 있는 게임이 출시됐을 때" },
    follow: { title: "팔로우한 제작자", line: "새 게임을 올렸을 때" },
  },
  failed: "저장하지 못했어요. Wi‑Fi나 데이터를 확인하고 다시 시도해 주세요.",
  count: (on: number) => (on === 0 ? "꺼짐" : `${on}개 켜짐`),
  mail: {
    subject: "Ruken 게임 소식",
    playtest: (game: string) => `${game} 플레이테스트에 참여하게 됐어요`,
    wishlist: (game: string) => `위시리스트에 있는 ${game} 게임이 출시됐어요`,
    follow: (game: string) => `팔로우한 제작자가 새 게임 ${game}을(를) 올렸어요`,
    hello: "새로 들어온 소식이에요.",
    change: "이메일로 받을 소식 고르기:",
    open: (game: string) => `${game} 열기`,
    pick: "이메일로 받을 소식 고르기",
  },
} satisfies PlayerNewsWords;
