import { countsIn, type Counted } from "../counts.ts";
import type { PeopleWordsShape } from "./shape.ts";

const count = countsIn("ko");
const retry = "다시 시도";
const connection = "Wi‑Fi나 데이터를 확인하고 다시 시도해 주세요.";
const restrictLine = "나에게 단 답글이 그 사람에게만 보여요.";

export const words = {
  locale: "ko",
  menu: {
    more: "더 보기", signIn: "먼저 로그인하기", report: "이 페이지 신고하기",
    mute: "뮤트", unmute: "뮤트 해제", restrict: "제한", unrestrict: "제한 해제", block: "차단", unblock: "차단 해제",
    memberMute: "상대의 리포스트와 리뷰를 숨겨요. 상대에게는 알리지 않아요.",
    makerMute: "피드에서 클립을 숨겨요. 내가 가진 게임은 계속 할 수 있어요.",
    unrestrictLine: "나에게 단 답글이 다시 모두에게 보여요.",
    restrictLine, memberBlock: "상대가 내 페이지를 보거나 나를 찾을 수 없어요.",
    makerBlock: "게임을 숨기고 팔로우를 끊어요. 내가 가진 게임은 계속 할 수 있어요.",
    muteToo: (name: string) => `${name} 님도 뮤트`,
    mutedToo: (name: string) => `${name} 님도 뮤트했어요.`,
    failed: `처리되지 않았어요. ${connection}`, retry,
  },
  ask: {
    block: (name: string) => `${name} 님을 차단할까요?`,
    blocking: "차단하는 중", blockLine: "상대가 내 페이지를 보거나, 나를 찾거나, 나에게 답할 수 없어요.",
    blockHint: "상대에게는 알리지 않아요. 설정의 ‘사람’에서 언제든 차단을 풀 수 있어요.",
    maker: "이 제작자의 게임이 검색과 피드에서 사라지고 팔로우도 끊겨요. 내가 가진 게임과 추가 콘텐츠는 라이브러리에서 계속 플레이할 수 있어요.",
    restrict: (name: string) => `${name} 님을 제한할까요?`,
    restricting: "제한하는 중",
    restrictLine: "내 리뷰와 토론에 단 답글이 그 사람에게만 보여요. 나는 상대의 페이지를 계속 볼 수 있어요. 상대에게는 알리지 않아요.",
    cancel: "취소", retry,
  },
  toast: {
    undo: "되돌리기", muted: (name: string) => `${name} 님을 뮤트했어요.`,
    unmuted: "리포스트와 리뷰가 다시 보여요.", makerUnmuted: "클립이 다시 보여요.",
    restricted: (name: string) => `${name} 님을 제한했어요. ${restrictLine}`,
    unrestricted: (name: string) => `${name} 님의 제한을 풀었어요.`,
    blocked: (name: string) => `${name} 님을 차단했어요.`, unblocked: (name: string) => `${name} 님의 차단을 풀었어요`,
  },
  list: {
    title: "사람", unmuted: (name: string) => `${name} 님의 뮤트를 풀었어요`, blocked: "차단함", muted: "뮤트함", restricted: "제한함",
    count: (n: number) => n === 0 ? "없음" : count(n, { other: "#명" }),
    empty: "아무도 없어요", hint: "차단, 뮤트, 제한한 사람이 여기에 표시돼요.",
    failed: "목록을 불러오지 못했어요", connection, retry, more: "더 보기", loading: "불러오는 중",
  },
  friendsSee: {
    title: "친구에게 보이는 것", line: "서로 팔로우하면 친구가 돼요. 친구는 내 페이지에서 아래 내용을 볼 수 있어요.",
    playing: "지금 하는 게임", played: "플레이한 게임", earned: "달성한 업적",
    hint: "게임에서 달성한 업적", failed: `저장하지 못했어요. ${connection}`,
  },
  activity: {
    title: "친구에게 보이는 것", playing: "지금 플레이 중", played: "이번 주에 플레이함", earned: "방금 달성함",
    award: (title: string, game: string) => `${game}의 ${title}`,
  },
  follows: {
    // Under the number on a page. `counted` is the number and its word on one line.
    followers: () => "팔로워", following: () => "팔로잉",
    counted: { followers: (shown: string) => `팔로워 ${shown}명`, following: ((shown) => `팔로잉 ${shown}명`) as Counted },
    search: "검색", follow: "팔로우", unfollow: "언팔로우",
    noFollowers: "아직 팔로워가 없어요", followersHint: "팔로워가 여기에 표시돼요.",
    noFollowing: "아직 아무도 팔로우하지 않아요", followingHint: "이 사람이 팔로우하는 사람이 여기에 표시돼요.",
    noMatch: "찾은 결과가 없어요", spelling: "철자를 확인하거나 더 짧은 단어로 찾아보세요.", everyone: "모두 보기",
    failed: "목록을 불러오지 못했어요", moreFailed: "더 불러오지 못했어요", connection, retry, more: "더 보기", loading: "불러오는 중",
  },
  video: {
    title: "영상 화질", auto: "자동", autoLine: "지금 연결 상태에서 가장 좋은 화질",
    save: "데이터 절약", saveLine: "클립이 덜 선명하고 데이터를 적게 써요",
    best: "최고 화질", bestLine: "클립이 가장 선명하고 데이터를 가장 많이 써요",
    hint: "피드와 게임 페이지의 클립에 적용돼요. 게임 화질은 게임이 정해요.", device: "이 기기에서",
  },
  page: {
    friends: "친구만 더 볼 수 있어요.", private: "내 페이지는 나만 볼 수 있어요", publish: "내 페이지 공개하기",
    reposts: "리포스트", reviews: "리뷰", reviewCount: () => "리뷰", noReposts: "아직 리포스트가 없어요", repostsHint: "리포스트가 여기에 표시돼요.",
    noReviews: "아직 리뷰가 없어요", reviewsHint: "리뷰가 여기에 표시돼요.", showAgain: "다시 보기",
    failed: `불러오지 못했어요. ${connection}`, retry, back: "피드로 돌아가기", more: "더 보기",
  },
  search: { signIn: "로그인하면 사람을 찾을 수 있어요.", games: (n: number) => count(n, { other: "게임 #개" }) },
} satisfies PeopleWordsShape;
