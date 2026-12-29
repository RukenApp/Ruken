import { countsIn } from "../counts.ts";
import type { YouWords } from "./shape.ts";

const count = countsIn("ko");

export const words = {
  title: "나", private: "나만 볼 수 있어요.", keep: "이어서 플레이",
  wishlistNews: "게임이 출시되는 날 알림함으로 알려 드릴게요.",
  library: "게임 라이브러리", tabName: "라이브러리", owned: "구매한 것", mine: "내 게임", find: "게임 찾기",
  games: (n: number) => !n ? "아직 없어요" : count(n, { other: "게임 #개" }),
  tabs: { played: "플레이함", wishlist: "위시리스트", playtests: "플레이테스트" },
  lists: { saved: "저장함", liked: "좋아요", reposts: "리포스트", sent: "보냄" },
  empty: {
    played: ["아직 플레이한 게임이 없어요", "플레이한 게임이 여기에 표시돼요."],
    wishlist: ["아직 위시리스트가 비어 있어요", "출시 전인 게임에서 ‘위시리스트’를 눌러 보세요."],
    playtests: ["아직 플레이테스트가 없어요", "제작자가 게임 테스트에 초대하면 여기에 표시돼요."],
    owned: ["아직 구매한 것이 없어요", "게임에서 산 추가 콘텐츠가 여기에 표시돼요."],
    saved: ["아직 저장한 게임이 없어요", "저장한 게임이 여기에 표시돼요."],
    liked: ["아직 좋아요를 누른 게임이 없어요", "좋아요를 누른 게임이 여기에 표시돼요."],
    reposts: ["아직 리포스트가 없어요", "리포스트가 여기에 표시돼요."],
    sent: ["아직 보낸 게임이 없어요", "친구에게 보낸 게임이 여기에 표시돼요."],
  },
  friends: (n: number) => count(n, { other: "친구 #명에게 보냄" }),
  gone: "이제 Ruken에 없어요 · 저장 데이터는 남아 있어요", today: "오늘", yesterday: "어제",
  daysAgo: (days: number) => count(days, { other: "#일 전" }),
  weeksAgo: (weeks: number) => weeks === 1 ? "지난주" : count(weeks, { other: "#주 전" }),
  inMonth: (month: string) => `${month}에`,
  failed: "저장하지 못했어요.", undoFailed: "되돌리지 못했어요.",
  duration: (seconds: number) => {
    const hours = Math.floor(seconds / 3600), minutes = Math.floor(seconds / 60);
    return hours ? count(hours, { other: "#시간" }) : minutes ? count(minutes, { other: "#분" }) : "1분 미만";
  },
  // A Korean `day` comes with its 일 on it: "29일".
  played: (time: string) => `${time} 플레이`, out: (day: string, month: string, time: string) => `${month} ${day} ${time} 출시`, now: "출시됨",
  invited: "테스트에 초대받았어요", asked: "테스트를 신청했어요", remove: "위시리스트에 있어요. 빼기",
  play: (game: string) => `${game} 플레이`, history: (time: string, day: string) => `${time} · ${day}`,
  about: "피드는 내가 보고, 플레이하고, 누르는 것으로 취향을 파악해요.",
  parent: "다른 사람들과 똑같은 게임이 보여요. 부모님이 동의하면 피드가 내 취향을 파악해요.",
  on: "끄면 다른 사람들과 똑같은 게임이 보여요.", off: "꺼져 있어요. 다른 사람들과 똑같은 게임이 보여요.",
  more: "더 보기", less: "덜 보기", nothing: "아직 없어요", watch: "클립을 몇 개 보면 피드가 취향을 파악하기 시작해요.",
  fresh: "피드 새로 시작하기", starting: "새로 시작하는 중", started: "새로 시작했어요",
  again: "첫날처럼 피드가 다시 시작돼요.", removeChip: (name: string) => `빼기: ${name}`,
} satisfies YouWords;
