import type { PublicWordsShape } from "./shape.ts";

export const words = {
  skip: "본문으로 건너뛰기",
  menu: {
    name: "주 메뉴", open: "메뉴", close: "메뉴 닫기",
    explore: "둘러보기", home: "홈", choose: "게임을 고르는 방법", makers: "제작자 안내", more: "더 보기",
    help: "도움말", makerHelp: "제작자 도움말",
    ruken: "Ruken", about: "소개", news: "소식", press: "언론 자료", apps: "앱 받기",
    smallPrint: "약관과 정책", terms: "이용약관", privacy: "개인정보", cookies: "쿠키", agreement: "제작자 계약",
  },
  join: {
    title: "무료 계정 만들기", line: "게임을 저장해 두고 좋아하는 제작자를 팔로우하세요.", button: "무료로 가입하기", signIn: "로그인",
  },
  back: "피드로 돌아가기",
  closing: "Ruken, 2026. Ruken 문자는 Ruken만 보내요. 인증번호를 절대 물어보지 않아요.",

  // Every line here is held to the spec's list of what is true today (2026-12-22-public-pages-design.md, part 7).
  home: {
    title: "Ruken - 매일 즐기는 게임기",
    description: "브라우저에서 바로 하는 짧고 재미있는 게임. 공개하기 전에 사람이 모두 플레이해 봐요.",
    headline: "짧고 재미있는 게임.", anywhere: "어디서나 플레이.",
    played: "모든 게임은 공개하기 전에 사람이 플레이해 봐요.", none: "대충 만든 게임 없음. 광고 없음. 다운로드 없음.",
    choose: "게임을 고르는 방법", watch: "피드 보기",
    today: "오늘의 추천", pick: "Ruken의 추천", by: (maker: string) => `제작: ${maker}`, play: "플레이",
    terms: "로그인하고 플레이하세요. 공개 베타 동안은 무료이고, 정식 출시부터 한 달에 $9.99예요.",
    clip: (game: string) => `${game} 플레이 클립`, playClip: "클립 재생",
    whyTitle: "추천하는 이유", whyBy: "Ruken 직원",
    // One text for each game's short name, in the owner's own words. With none, Home leaves the note out.
    why: {},
    good: "별로인 게임 백 개보다 좋은 게임 하나를 보여 드리고 싶어요.",
    // Which of the two shows is `aiLooksFirst` in src/features/pages/check.ts.
    check: {
      person: "통과하는 게임은 모두 사람이 플레이해 봐요. 그러지 않고 공개되는 게임은 없어요.",
      ai: "Ruken AI가 먼저 보고, 시작되지 않거나 광고가 있는 게임처럼 분명히 안 되는 것만 거절해요. 나머지는 모두 사람이 플레이해 봐요.",
    },
    send: "내 게임 보내기",
    soon: {
      title: "Ruken이 곧 선보일 게임", mark: "출시 예정",
      line: "Ruken이 직접 게임 8개를 만들고 있어요. 출시되면 로그인 없이 영원히 무료예요.",
    },
    own: {
      "dust-bunny": "작은 청소기 하나, 30초, 그리고 먼지투성이 집.",
      "night-market": "간식을 조합해서 손님들이 떠나기 전에 내주세요.",
      "who-lives-where": "단서를 읽고 모두에게 맞는 집을 찾아 주세요. 하루에 하나씩.",
      "rooftop-golf": "도시 옥상에서 즐기는 퍼팅. 매일 새로운 홀이 나와요.",
      "one-more-lap": "누르면 드리프트, 놓으면 직진. 내 최고 기록을 깨 보세요.",
      "still-water": "낚싯줄을 던지고 입질을 기다려 별난 물고기 도감을 채우세요.",
      lamplighter: "계속 움직이기만 하세요. 등불이 어둠과 싸워 줘요.",
      "soup-of-the-day": "냄비에 카드를 넣어 까다로운 손님의 마음을 사로잡으세요.",
    },
    cost: {
      title: "가격",
      parts: [
        { when: "지금, 공개 베타 동안", price: "무료", line: "무료 계정으로 모든 게임을 할 수 있어요." },
        { when: "정식 출시부터", price: "한 달에 $9.99", line: "다른 제작자들의 모든 게임을 할 수 있어요. 결제 수단을 등록하지 않으면 요금이 청구되지 않아요." },
        { when: "언제나", price: "무료, 로그인 없음", line: "Ruken이 만드는 게임은 출시되면 계정도 멤버십도 영원히 필요 없어요." },
      ],
    },
    apps: { title: "앱 받기", line: "Ruken은 브라우저에서 쓸 수 있어요. 원하면 앱도 있어요." },
    promises: {
      label: "Ruken의 약속",
      list: [
        { title: "대충 만든 게임 없음", line: "모든 게임은 공개하기 전에 사람이 플레이해 봐요." },
        { title: "광고 없음", line: "게임 전에도, 게임 중에도 없어요." },
        { title: "다운로드 없음", line: "휴대폰, 태블릿, 컴퓨터에서 플레이하세요." },
        { title: "게임패드가 있나요?", line: "모든 게임에서 쓸 수 있어요." },
      ],
    },
  },
} satisfies PublicWordsShape;
