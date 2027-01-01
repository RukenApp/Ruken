import { agoIn } from "../relative-time.ts";
import type { GamePageWords } from "./shape.ts";

export const words = {
  translated: { from: "영어에서 번역됨", original: "원문 보기", again: "번역 보기" },
  gameReport: {
    title: "이 게임 신고하기",
    signedOut: "게임을 신고하려면 로그인해 주세요.",
    own: "내 게임은 신고할 수 없어요.",
    limited: "신고를 너무 많이 보냈어요. 나중에 다시 시도해 주세요.",
    failed: "신고를 접수하지 못했어요. 다시 시도해 주세요.",
    saved: "이 게임을 신고했어요.",
    change: "바꾼 내용 저장",
    withdraw: "신고 취소하기",
    kept: "신고를 취소하지 못했어요. 다시 시도해 주세요.",
    note: "더 자세히 알려 주세요 (선택)",
    thanks: "고마워요.",
    soon: "살펴볼게요.",
  },
  help: (maker: string) => `${maker} 님에게 도움받기`,
  bell: (game: string) => `${game} 소식 받기`,
  unreposted: "리포스트를 취소했어요",
  comesOut: (date: string, time: string) => `${date} ${time} 출시`,
  today: (time: string, hours: number, minutes: number) =>
    `오늘 ${time} 출시 · ` +
    [hours && `${hours}시간`, (minutes || !hours) && `${minutes}분`].filter(Boolean).join(" ") +
    " 남음",
  also: "그 밖에",
  needsPad: "여기서 플레이하려면 게임패드가 필요해요.",
  under: (size: string) => `${size} 미만`,
  updated: (when: string) => `${when} 업데이트`,
  ago: agoIn("ko", "방금"),
  comes: "출시 예정",
  played: "플레이한 사람",
  noDownload: "다운로드 없음",
  own: { title: "내가 만든 게임이에요", line: "플레이어에게 보이는 그대로예요.", edit: "스튜디오에서 수정" },
  retired: "마감됨",
  few: "달성한 사람 10명 미만",
  outNow: "출시됐어요! 위시리스트에 담아 둔 게임이에요.",
  report: {
    review: "이 리뷰 신고하기",
    answer: "이 답변 신고하기",
    talk: "이 토론 신고하기",
    reply: "이 답글 신고하기",
    change: "바꾼 내용 저장",
    withdraw: "신고 취소하기",
    reasons: {
      not_for_kids: "어린이에게 적절하지 않아요",
      hateful: "악의적이거나 혐오스러워요",
      scam: "사기이거나 비밀번호를 물어봐요",
      private_info: "누군가의 개인정보가 드러나 있어요",
    },
  },
} satisfies GamePageWords;
