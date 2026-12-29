import { countsIn } from "../counts.ts";
import type { ReviewWords } from "./shape.ts";

const count = countsIn("ko");

export const words = {
  changeShort: "수정", beKind: "친절하게 써 주세요. 다른 사람들이 읽어요.",
  saveFailed: "저장하지 못했어요.", checkConnection: "Wi-Fi나 데이터를 확인하고 다시 시도해 주세요.",
  title: "리뷰", mine: "내 리뷰", write: "리뷰 쓰기", change: "리뷰 수정",
  save: "바꾼 내용 저장", remove: "내 리뷰 삭제", pick: "별을 골라 주세요", missing: "먼저 별 개수를 골라 주세요.",
  stars: ["나와 안 맞아요", "괜찮아요", "좋아요", "정말 좋아요", "최고예요"],
  friend: "친구에게 해 보라고 하고 싶나요?", yes: "네", no: "아니요", helpful: "도움이 됐나요?",
  posted: "리뷰를 올렸어요", saved: "저장했어요", deleted: "리뷰를 삭제했어요", failed: "보내지 못했어요.",
  how: "별 몇 개인가요?", post: "리뷰 올리기", thought: "어땠나요?",
  placeholder: "무엇이 좋았나요? 무엇이 더 나아지면 좋을까요?", maker: "제작자", makerNote: "내 게임에는 리뷰를 쓸 수 없어요.",
  count: (n: number) => count(n, { other: "리뷰 #개" }),
  allCount: (n: number) => n === 1 ? "리뷰 모두 보기" : count(n, { other: "리뷰 #개 모두 보기" }),
  time: (s: number) => s < 3600 ? count(Math.floor(s / 60), { other: "#분" }) : count(Math.floor(s / 3600), { other: "#시간" }),
  played: (time: string) => `${time} 플레이`, show: (time: string) => `${time} 플레이했다고 표시하기`,
  picked: (stars: string, description: string) => `${stars}: ${description}`,
  takenDown: "Ruken이 내린 글이에요.",
  none: "아직 리뷰가 없어요", loadFailed: "리뷰를 불러오지 못했어요", all: "모든 리뷰", more: "리뷰 더 보기",
  noScore: "아직 점수가 없어요", threshold: "리뷰가 3개 모이면 점수가 표시돼요.", fresh: "신규", loved: "플레이어들이 좋아해요",
  fromPlaytest: "플레이테스트에서 플레이", changed: "수정됨", keepPlaying: "계속 플레이",
  sort: { helpful: "도움이 된 순", newest: "최신순", lowest: "낮은 점수순", playtest: "플레이테스터 리뷰" },
  wait: (minutes: number) => count(minutes, { other: "15분 플레이하면 리뷰를 쓸 수 있어요. #분 남았어요." }),
  recommend: (percent: number) => `${percent}%가 친구에게 추천해요`,
} satisfies ReviewWords;
