import { countsIn } from "../counts.ts";
import type { ProfileWords } from "./shape.ts";

const count = countsIn("ko");

export const words = {
  /** Stands in for a name that is hidden. Everybody has one. */
  standIn: (n: number) => `플레이어 ${n}`,
  makerPage: {
    edit: "페이지 수정", more: "더 보기", links: "링크", games: "게임", gameCount: () => "게임", team: "팀", elsewhere: "다른 곳에서", share: "이 페이지 공유하기",
    kinds: { label: "표시 방식", member: "회원", maker: "제작자", creator: "크리에이터" }, play: (game: string) => `${game} 플레이`,
    gone: "없는 페이지예요", moved: "옮겨졌거나 내려갔어요.", back: "피드로 돌아가기",
    gameOn: (site: string) => `${site}에 있는 게임`,
    title: "링크 이름을 써 주세요.", titleLong: "링크 이름은 60자까지 쓸 수 있어요.",
    addressLong: "주소가 너무 길어요.", https: "링크는 https:// 로 시작해야 해요",
    limit: "링크는 30개까지 넣을 수 있어요.", kind: "링크 종류를 골라 주세요.",
    unknown: "아직 그 사이트의 아이콘이 없어요. 링크로 추가해 주세요.",
    sections: "각 섹션은 한 번만 골라 주세요.",
    photoType: "사진은 JPEG, PNG, WebP 파일이어야 해요.",
    photoLarge: (size: string) => `사진이 ${size} MB예요. 사진은 5 MB까지 올릴 수 있어요.`,
    photoBad: "사진 파일이 아닌 것 같아요. JPEG나 PNG로 저장해서 다시 시도해 주세요.",
    taken: "이미 쓰는 주소예요. 다른 주소를 골라 주세요.", address: "글자, 숫자, 점, 하이픈으로 3~30자를 써 주세요.",
    name: "1~40자로 써 주세요.", line: "100자까지 쓸 수 있어요.", theme: "여기에 있는 색상 중에서 골라 주세요.",
    confirm: "내 페이지 주소를 입력해 주세요.", missing: "그 링크가 없어요.",
    sites: { steam: "Steam", itch: "itch.io", google: "Google Play", apple: "App Store", epic: "Epic Games", gog: "GOG" },
  },
  pageEditor: {
    title: "내 페이지", back: "뒤로", save: "저장", saving: "저장하는 중…", next: "다음",
    failed: "저장하지 못했어요. 다시 시도해 주세요.", see: "내 페이지 보기",
    opened: (n: number) => count(n, { other: "#번 열렸어요." }),
    rooms: { banner: "배너", sections: "섹션", address: "주소", name: "이름", about: "내 소개", photo: "사진", colours: "색상", links: "링크" },
    use: "이걸로 하기", takeOff: "배너 빼기", saved: "저장했어요",
    sections: { links: "링크", activity: "친구에게 보이는 것", reposts: "리포스트", reviews: "리뷰", games: "게임" },
    questions: {
      banner: "페이지에 쓸 배너를 골라 주세요", sections: "페이지에 무엇을 넣을까요?",
      address: "페이지 주소를 정해 주세요", name: "페이지에 어떤 이름을 쓸까요?", about: "나를 한 줄로 소개해 주세요",
      photo: "페이지에 쓸 사진을 추가해 주세요", colours: "페이지 색상을 골라 주세요", "take-down": "페이지를 내릴까요?",
    },
    address: (handle: string) => `ruken.io/@${handle}`,
    fanLink: "주소를 바꾸면 ‘팬 데려오기’ 링크도 바뀌어요. 이전 링크는 더 이상 쓸 수 없고, 다른 사람이 이전 주소를 쓰게 되면 그 사람의 팬으로 집계돼요. 그러니 새 링크를 공유해 주세요.",
    photo: "사진 고르기", another: "다른 사진 고르기", original: "Ruken", theme: (id: number) => `Wada ${id}`,
    previous: "이전 색상", more: "색상 더 보기",
    range: (from: number, to: number, total: number) => `${total}개 중 ${from}–${to}`,
    add: "링크 추가", change: "바꾸기", hide: "숨기기", show: "보이기", up: "위로", down: "아래로", remove: "삭제",
    what: "링크에 뭐라고 쓸까요?", where: "어디로 연결할까요?", label: "링크 이름", kind: "링크 종류",
    kinds: { link: "링크", game_elsewhere: "다른 곳에 있는 게임", social: "작은 아이콘 (YouTube, Discord 등)" },
    takeDown: "내리기", putBack: "다시 올리기", unlisted: "페이지가 내려가 있어요.",
    confirm: (handle: string) => `게임은 내려가지 않아요. 페이지를 내리려면 내 주소를 입력해 주세요: @${handle}`,
  },
  // A name or a line of theirs that we hid. They can pick a new one at once.
  hid: {
    waits: { row: "사람이 살펴볼 때까지 숨김", name: "사람이 살펴볼 때까지 이름을 숨겼어요. 지금 새 이름을 고를 수 있어요.", line: "사람이 살펴볼 때까지 한 줄 소개를 숨겼어요. 지금 새로 쓸 수 있어요." },
    down: { row: "내려감", name: "이름을 내렸어요. 지금 새 이름을 고를 수 있어요.", line: "한 줄 소개를 내렸어요. 지금 새로 쓸 수 있어요." },
  },
  checks: {
    held: "확인 중", note: "사람이 살펴볼 때까지 플레이어에게 보이지 않아요. 지금 다른 것을 고를 수 있어요.",
    refused: { photo: "새 사진은 쓸 수 없었어요", banner: "새 배너는 쓸 수 없었어요" },
    keeps: { photo: "이전 사진이 그대로 있어요.", banner: "이전 배너가 그대로 있어요." },
    another: { photo: "다른 사진 고르기", banner: "다른 배너 고르기" },
    link: "이 링크는 쓸 수 없었어요",
    linkReasons: {
      sexual: "노출이나 성적인 내용으로 연결돼요.", violence: "너무 잔인한 내용으로 연결돼요.", hateful: "악의적이거나 혐오스러운 내용으로 연결돼요.",
      copied: "다른 사람인 척해요.", unsafe: "안전하지 않은 사이트예요.", scam: "사기이거나 비밀번호를 물어봐요.",
      other: "허용하지 않는 내용으로 연결돼요.",
    },
    pictureReasons: {
      sexual: "노출이나 성적인 내용이 있었어요.", violence: "너무 잔인했어요.", hateful: "악의적이거나 혐오스러웠어요.",
      copied: "다른 사람의 것이었어요.", unsafe: "플레이어에게 안전하지 않았어요.", scam: "사기처럼 보였어요.",
      other: "허용하지 않는 내용이 있었어요.",
    },
  },
  // Said to a page's owner while Ruken has it down. The keys are the reasons staff can give.
  takenDown: {
    title: "Ruken이 내 페이지를 내렸어요", line: "다른 사람은 내 페이지를 볼 수 없어요.",
    reasons: {
      sexual: "어린이에게 적절하지 않았어요.", hateful: "악의적이거나 혐오스러웠어요.", copied: "다른 사람인 척했어요.",
      scam: "나쁜 곳으로 연결되는 링크가 있었어요.", other: "허용하지 않는 내용이 있었어요.",
    },
  },
  pageReport: {
    title: "이 페이지 신고하기", withdraw: "신고 취소", change: "신고 수정",
    reasons: { sexual: "어린이에게 적절하지 않아요", hateful: "악의적이거나 혐오스러워요",
      copied: "다른 사람인 척해요", scam: "나쁜 곳으로 연결되는 링크가 있어요" },
    failed: "신고를 불러오지 못했어요.", kept: "신고를 취소하지 못했어요.",
  },
} satisfies ProfileWords;
