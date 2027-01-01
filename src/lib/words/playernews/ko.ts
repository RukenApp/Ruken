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
  stop: {
    title: "이 이메일을 그만 받을까요?",
    player: "게임과 팔로우한 제작자 소식 이메일을 더 보내지 않을게요.",
    maker: "내 게임과 스튜디오에 대한 이메일을 더 보내지 않을게요.",
    still: "코드와 계정에 대한 안내는 계속 보내 드려요.",
    press: "이 이메일 그만 받기",
    done: "이제 보내지 않아요",
    line: "이 소식은 더 이상 이메일로 보내지 않을게요.",
    back: "일부 다시 켜기",
  },
  mail: {
    subject: "Ruken 게임 소식",
    playtest: (game: string) => `${game} 플레이테스트에 참여하게 됐어요`,
    wishlist: (game: string) => `위시리스트에 있는 ${game} 게임이 출시됐어요`,
    follow: (game: string) => `팔로우한 제작자가 새 게임 ${game}을(를) 올렸어요`,
    hello: "새로 들어온 소식이에요.",
    change: "이메일로 받을 소식 고르기:",
    open: (game: string) => `${game} 열기`,
    pick: "이메일로 받을 소식 고르기",
    stop: "이 이메일 그만 받기",
  },
} satisfies PlayerNewsWords;
