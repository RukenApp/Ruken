import { countsIn } from "../counts.ts";
import { agoIn } from "../relative-time.ts";
import type { TalkWords } from "./shape.ts";

const count = countsIn("ko");

export const words = {
  title: "토론하기", start: "토론 시작", all: (n: number) => count(n, { other: "토론 #개 모두 보기" }),
  count: (n: number) => count(n, { other: "토론 #개" }),
  sortLabel: "토론 정렬", stop: "중지",
  empty: "아직 토론이 없어요", tip: "질문을 하거나 팁을 나눠 보세요.",
  sorts: { busy: "활발한 순", newest: "최신순", maker: "제작자 글" },
  maker: "제작자", pinned: "고정됨", closed: "제작자가 닫음",
  closedBy: (name: string) => `${name} 님이 이 토론을 닫았어요. 새 답글을 달 수 없어요.`,
  players: (game: string) => `${game} 게임을 하는 사람이 답글을 달 수 있어요.`,
  replies: (n: number) => count(n, { other: "답글 #개" }),
  replying: (name: string) => `${name} 님에게 답글 쓰는 중`,
  more: (n: number, name: string) => count(n, { other: `${name} 님에게 달린 답글 #개 더 보기` }),
  started: (when: string) => `${when} 시작`, last: (when: string) => `마지막 답글 ${when}`,
  signIn: "로그인하고 답글 쓰기", reply: "답글", change: "수정", changed: "· 수정됨", remove: "삭제",
  name: "토론 제목", missing: "먼저 토론 제목을 써 주세요.", body: "자세한 내용",
  bodyPlaceholder: "질문이나 팁, 재미있었던 순간을 나눠 보세요.", bodyHint: "친절하게 써 주세요. 다른 사람들이 읽어요.",
  post: "올리기", posting: "올리는 중", failed: "올리지 못했어요. 다시 시도해 주세요.",
  posted: "토론을 올렸어요", deleted: "토론을 삭제했어요", hidden: "Ruken이 내린 글이에요.",
  question: "무엇에 대한 토론인가요?", postTalk: "토론 올리기", gone: "없어진 토론이에요.", none: "아직 답글이 없어요",
  edit: "토론 수정", save: "바꾼 내용 저장", cancel: "취소", signStart: "로그인하고 토론 시작하기",
  playFirst: (game: string) => `토론을 시작하려면 먼저 ${game} 게임을 해 보세요.`,
  write: "답글 쓰기", changing: "답글 수정하는 중", send: "답글 올리기", share: "공유",
  actionFailed: "안 됐어요. 다시 시도해 주세요.",
  ago: agoIn("ko", "방금"),
} satisfies TalkWords;
