import { countsIn } from "../counts.ts";
import type { NoticesWords } from "./shape.ts";

const count = countsIn("ko");

export const words = {
  locale: "ko",
  title: "알림 설정",
  tile: "이메일로 받을 소식을 골라 주세요",
  back: "스튜디오",
  line: (email: string) =>
    `모든 소식은 스튜디오에 남아요. ${email} 주소로도 받을 소식을 골라 주세요. 팀이 아니라 나에게만 적용돼요.`,
  change: "이메일 바꾸기",
  none: "먼저 이메일을 추가해 주세요. 그러면 무엇을 받을지 고를 수 있어요.",
  add: "이메일 추가",
  soon: "이메일로, 한 시간 안에",
  daily: "이메일로, 하루에 한 번",
  off: "스튜디오에서만",
  failed: "저장하지 못했어요. Wi‑Fi나 데이터를 확인하고 다시 시도해 주세요.",
  kinds: {
    help: "플레이어의 도움 요청",
    reports: "신고 처리 결과",
    checks: "Ruken의 검토 결과",
    oks: "내 승인이 필요한 변경",
    playtesters: "플레이테스트 신청",
    reviews: "새 리뷰",
    sales: "판매",
    team: "새 팀원 합류",
    talks: "새 토론",
  },
  mail: {
    subject: "Ruken 스튜디오 소식",
    hello: "새로 들어온 소식이에요.",
    lines: {
      help: (n: number, game: string) => count(n, { other: `플레이어 #명이 ${game} 게임에 대해 도움을 요청했어요.` }),
      reports: (n: number) => count(n, { other: "신고에 대한 Ruken의 답변이 #개 있어요." }),
      checks: (_n: number, name: string) => `${name}에 관한 Ruken의 소식이 있어요.`,
      oks: (_n: number, game: string) => `누군가 ${game} 게임을 수정했어요. 내 승인이 필요해요.`,
      playtesters: (n: number, game: string) =>
        count(n, { other: `플레이어 #명이 ${game} 게임의 플레이테스트를 신청했어요.` }),
      reviews: (n: number, game: string) => count(n, { other: `${game}에 새 리뷰가 #개 있어요.` }),
      sales: (n: number, game: string) => count(n, { other: `${game}에서 추가 콘텐츠가 #개 팔렸어요.` }),
      team: (n: number, studio: string) => count(n, { other: `#명이 ${studio} 팀에 들어왔어요.` }),
      talks: (n: number, game: string) => count(n, { other: `${game}에 새 토론이 #개 있어요.` }),
    },
    change: "이메일로 받을 소식 고르기:",
    look: "보기",
    pick: "이메일로 받을 소식 고르기",
    stop: "이 이메일 그만 받기",
  },
  cli: {
    noEmail: "먼저 ruken.io 설정에서 이메일을 추가해 주세요.",
    young: "18세 이상만 쓸 수 있어요.",
    missing: "찾을 수 없어요.",
    pick: "어떤 것을 켜거나 끌지 알려 주세요. on 또는 off로 써 주세요.",
  },
} satisfies NoticesWords;
