import { countsIn } from "../counts.ts";
import type { TextWordsShape } from "./shape.ts";

const count = countsIn("ko");

export const words = {
  locale: "ko",
  title: "문자 알림",
  line: "어떤 문자를 받을지 골라 주세요. 로그인 인증번호는 항상 보내요.",
  kinds: {
    playtest: { title: "플레이테스트 초대", line: "제작자가 참여를 받아 줬을 때" },
    answer: { title: "Ruken의 답변", line: "Ruken 직원이 답했을 때" },
    extra: { title: "새 추가 콘텐츠", line: "내가 가진 게임에 나왔을 때" },
    wishlist: { title: "위시리스트 게임 출시", line: "" },
  },
  stopped: {
    title: "STOP이라고 답장해서 모두 꺼졌어요",
    line: "같은 번호로 START를 보낸 다음, 원하는 알림을 켜 주세요.",
    account: "그때까지는 비밀번호 변경 같은 계정 관련 문자도 보낼 수 없어요. 로그인 인증번호는 계속 보내요.",
  },
  fine: "문자 하나에 링크는 많아야 하나이고, 항상 ruken.io 링크예요. 아무 문자에나 STOP이라고 답장하면 모두 멈춰요. 문자와 데이터 요금이 나올 수 있어요.",
  failed: "저장하지 못했어요. Wi‑Fi나 데이터를 확인하고 다시 시도해 주세요.",
  count: (on: number) => (on === 0 ? "꺼짐" : count(on, { other: "#개 켜짐" })),
} satisfies TextWordsShape;
