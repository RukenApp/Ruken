import type { HelpChatWordsShape } from "./shape.ts";

export const words = {
  locale: "ko",
  title: "Ruken에 물어보기",
  lede: "Ruken의 AI 도우미가 먼저 답해요. 사람이 필요하면 Ruken 직원이 이어받아요.",
  first: "무엇을 도와드릴까요?", write: "여기에 쓰세요…",
  back: "Ruken에 답장하기", more: "더 적기", reply: "답장하기",
  send: "Ruken에 보내기", sending: "보내는 중", retry: "다시 시도",
  notSent: "보내지 못했어요. 쓴 글은 그대로 남아 있어요.", notDone: "처리되지 않았어요. Wi-Fi나 데이터를 확인하고 다시 시도해 주세요.",
  many: "오늘은 메시지를 많이 보냈어요. 내일 다시 쓸 수 있어요.",
  you: "나", helper: "Ruken 도우미", ai: "AI", thinking: "도우미가 쓰는 중이에요", person: (name: string | null) => name ? `Ruken의 ${name} 님` : "Ruken 직원",
  from: (title: string) => `더 읽어 보기: ${title}`,
  unknown: "그건 잘 모르겠어요. 조금 더 알려 줄 수 있나요? ‘아직 도움이 필요해요’를 누르면 Ruken 직원이 답해요.",
  failed: "도우미가 답하지 못했어요", check: "Wi-Fi나 데이터를 확인하고 다시 시도해 주세요.", loadFailed: "대화를 불러오지 못했어요",
  waits: "이제 Ruken 직원이 질문을 받았어요. 여기에 답하고, 알림함으로도 알려 드려요.",
  has: (name: string) => `${name} 님이 맡았어요. 답하면 알림함으로 알려 드릴게요.`,
  fix: "해결됐어요", still: "아직 도움이 필요해요", fixed: "해결돼서 다행이에요. 알려 주셔서 고마워요.",
  closed: "끝난 대화예요.", another: "다른 것 물어보기",
  report: "이 답변 신고하기", reported: "Ruken 직원이 살펴볼 거예요. 질문은 계속 열려 있어요.",
  answered: (name: string | null) => `${name ? `Ruken의 ${name} 님` : "Ruken 직원"}이 질문에 답했어요`, about: (question: string) => `Ruken에 물어보기 · “${question}”`,
} satisfies HelpChatWordsShape;
