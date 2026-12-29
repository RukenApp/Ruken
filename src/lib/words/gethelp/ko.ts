import type { GetHelpWordsShape } from "./shape.ts";

export const words = {
  locale: "ko",
  title: (maker: string) => `${maker} 님에게 도움받기`,
  hint: "제작자 팀이 볼 수 있어요. 둘 중 한 명이 신고하면 Ruken 직원도 봐요. 답변은 알림함으로 와요.",
  topics: { wont_start: "시작되지 않아요", save: "저장 데이터 문제", other: "다른 문제" },
  happened: "무슨 일이 있었나요?", pick: "무엇에 관한 것인지 골라 주세요", say: "무슨 일인지 적어 주세요",
  send: (name: string) => `${name} 님에게 보내기`, sending: "보내는 중", retry: "다시 시도",
  failed: "보내지 못했어요. Wi‑Fi나 데이터를 확인하고 다시 시도해 주세요.",
  sent: (maker: string) => `${maker} 님에게 보냈어요`, sentHint: "답변은 알림함으로 와요.", done: "완료",
  /** Under a question that nobody can write in any more. It doesn't say why, as that would tell where the other one lives. */
  shut: "여기서는 더 이상 메시지를 보낼 수 없어요.",
  thread: {
    title: "내 질문", hint: (maker: string) => `나와 ${maker} 님의 팀이 볼 수 있어요. 둘 중 한 명이 신고하면 Ruken 직원도 봐요.`,
    hidden: "내려진 답변이에요.", hiddenMessage: "내려진 메시지예요.", checking: "확인 중인 메시지예요.",
    sent: (maker: string) => `${maker} 님에게 전달됐어요. 답하면 알림함으로 알려 드릴게요.`,
    add: "더 적기", waiting: (maker: string) => `${maker} 님이 2일 동안 답하지 않았어요.`,
    waitingHint: "내용을 더 적거나 도움말을 찾아볼 수 있어요.", help: "도움말", ask: "대신 Ruken에 물어보기",
    fix: "해결됐어요", reply: "답장하기", report: "이 답변 신고하기",
    replyTo: (maker: string) => `${maker} 님에게 답장하기`, addTo: "질문에 더 적기",
    write: "여기에 쓰세요…", failed: "보내지 못했어요. 쓴 글은 그대로 남아 있어요.",
    fixed: (maker: string) => `해결돼서 다행이에요. ${maker} 님에게도 알렸어요.`,
    reopen: "아직 도움이 필요해요", loadFailed: "질문을 불러오지 못했어요",
  },
  answer: {
    title: (player: string) => `${player} 님의 도움 요청`,
    hint: (player: string) => `${player} 님과 내 팀이 볼 수 있어요. 둘 중 한 명이 신고하면 Ruken 직원도 봐요. 답변은 ${player} 님의 알림함으로 가요.`,
    details: (game: string, topic: string, time: string) => `${game} · ${topic} · ${time}`,
    write: (player: string) => `${player} 님에게 쓰기`, sending: "보내는 중…",
    failed: "보내지 못했어요. Wi-Fi나 데이터를 확인하고 다시 시도해 주세요.",
    sent: (player: string) => `${player} 님의 알림함으로 보냈어요.`,
    sentHint: (player: string) => `${player} 님이 답장하면 스튜디오 알림함에 표시돼요.`,
    back: "스튜디오 알림함으로 돌아가기", report: "이 메시지 신고하기",
  },
  report: {
    title: "무엇이 문제인가요?",
    reasons: { hateful: "악의적이거나 혐오스러워요", scam: "비밀번호나 돈을 요구해요", spam: "스팸이에요", other: "다른 이유" },
    note: "무엇이 문제인지 알려 주세요 (선택)", send: "신고 보내기", thanks: "알려 주셔서 고마워요",
    sent: "Ruken 직원이 살펴볼 거예요. 질문은 계속 열려 있어요.",
    sentMaker: "Ruken 직원이 살펴볼 거예요. 스튜디오 알림함으로 알려 드릴게요.",
  },
  /** Under the line that says who sees the chat, while our AI checks messages. `harm` is for when it can't hide a scam: then only the harm is said. */
  checks: {
    all: "Ruken AI가 메시지에 사기나 아동에게 해로운 내용이 있는지 확인해요. 그런 메시지는 숨길 수 있고, 그러면 Ruken 직원이 그 메시지를 봐요.",
    harm: "Ruken AI가 메시지에 아동에게 해로운 내용이 있는지 확인해요. 그런 메시지는 숨길 수 있고, 그러면 Ruken 직원이 그 메시지를 봐요.",
  },
} satisfies GetHelpWordsShape;
