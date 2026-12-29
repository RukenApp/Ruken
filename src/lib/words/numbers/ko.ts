import type { Counted } from "../counts.ts";
import type { NumbersWords } from "./shape.ts";

export const words = {
  locale: "ko",
  emptyLine: (game: string) => `누군가 ${game} 게임을 하면 몇 명이 했는지, 다시 왔는지 볼 수 있어요.`,
  onLast: { "7d": (change: string) => `지난주보다 ${change}`, "28d": (change: string) => `이전 28일보다 ${change}`, "12m": (change: string) => `이전 한 해보다 ${change}` },
  ofPlayers: (percent: string) => `플레이어의 ${percent}`,
  best: ((day, people) => `가장 많이 플레이한 날은 ${day}이에요: ${people}명.`) as (day: string, people: string, n: number) => string,
  everyDay: "날짜별로 보기",
  people: ((shown) => `${shown}명`) as Counted,
  since: (day: string) => `${day}부터 집계하기 시작했어요.`,
  none: "아직 보여 줄 것이 없어요.",
  feed: {
    title: "피드에서 플레이까지", lede: "단계마다 얼마나 이어졌는지 보여 줘요.",
    shown: "클립을 봄", watched: "3초 시청", played: "‘플레이’ 누름", stayed: "5분 플레이",
    ofWatched: (percent: string) => `시청한 사람의 ${percent}`, ofPlayed: (percent: string) => `누른 사람의 ${percent}`,
  },
  clips: {
    title: "내 클립", lede: "어떤 클립을 보고 ‘플레이’를 누르는지 보여 줘요.", best: "최고",
    upright: (n: number) => `세로 클립 ${n}`, wide: (n: number) => `가로 클립 ${n}`,
    shown: ((times) => `${times}번 표시`) as Counted, shownFew: "10번 미만 표시",
    tapped: (percent: string) => `${percent}가 ‘플레이’를 누름`, tappedFew: "‘플레이’를 누른 사람 10명 미만",
  },
  alike: (game: string, percent: string) => `${game} 게임과 비슷한 게임: 약 ${percent}가 다음 날 다시 와요.`,
  sources: { title: "어디에서 왔나요", feed: "피드", maker_page: "내 페이지", friend: "친구가 보냄", search: "검색", other: "다른 곳" },
  devices: { title: "무엇으로 플레이했나요", phone: "휴대폰", computer: "컴퓨터", tablet: "태블릿" },
  places: { title: "어디에 사나요", other: "다른 지역" },
  money: {
    title: "수익", pool: "회원의 플레이 시간", poolLine: "회원 기금에서 받는 내 몫",
    rule: "추가 콘텐츠 수익은 수수료를 뺀 금액이고, 팔린 날에 표시돼요. 플레이 시간 수익은 그 달의 정산서가 확정되면 더해져요. 크리에이터에게 주는 돈은 여기서 빼지 않아요.",
  },
  reviews: {
    title: "리뷰", score: "지금 점수", fresh: "새 리뷰", all: "모든 리뷰", few: "리뷰가 3개 이상이면 점수가 나와요.",
    moved: { up: (was: string) => `${was}에서 올라감`, down: (was: string) => `${was}에서 내려감`, same: "이전과 같음" },
  },
  share: (game: string) => `${game} 공유하기`,
  exact: "판매와 리뷰는 하나하나 정확히 세요.",
  privacy: "플레이어가 누구인지는 절대 보여 주지 않아요. 플레이어 수는 10명 단위로 반올림하고, 10명 미만인 그룹은 숫자를 표시하지 않아요. Ruken CLI에서도 같은 숫자를 볼 수 있어요.",
  sheet: {
    get: "스프레드시트 받기", short: "스프레드시트", making: "만드는 중", ready: "스프레드시트가 준비됐어요.", failed: "스프레드시트를 만들지 못했어요.", before: "이전 점수",
    name: (game: string, period: string) => `ruken-${game}-통계-${period}.csv`,
    columns: { part: "부분", what: "항목", number: "숫자", unit: "단위" },
    since: "집계 시작", alike: "비슷한 게임의 다음 날 재방문", all: "전체", people: "명", percent: "퍼센트", minutes: "분", times: "번", dollars: "미국 달러",
    percentPlayed: "‘플레이’를 누른 퍼센트", middle: "중간값", sold: "판매", stars: "별", reviews: "리뷰",
  },
} satisfies NumbersWords;
