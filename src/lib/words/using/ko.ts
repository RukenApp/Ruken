import type { UsingWords } from "./shape.ts";

/** "내가", 또는 "Leo 님이". */
const by = (who: string | null) => (who ? `${who} 님이` : "내가");

export const words: UsingWords = {
  locale: "ko",
  title: "Ruken을 사용할 계정",
  open: name => `${name}. 다른 계정으로 Ruken 사용하기`,
  you: "나",
  news: n => `새 소식 ${n}개`,
  start: "새 스튜디오 만들기",
  yours: "어떤 계정으로 Ruken을 사용하든 게임, 저장 데이터, 설정은 그대로 내 것이에요.",
  failed: "처리하지 못했어요. Wi-Fi나 데이터를 확인하고 다시 시도해 주세요.",
  gone: "이제 그 스튜디오로 Ruken을 사용할 수 없어요.",
  changed: {
    title: "이 페이지는 최신이 아니에요",
    line: "페이지를 연 뒤에 Ruken을 사용하는 계정이 바뀌어서 아무것도 저장되지 않았어요.",
    go: "다시 불러오기",
  },
  team: "소유자와 편집할 수 있는 사람만 볼 수 있어요.",
  followBack: "맞팔로우",
  level: {
    owner: studio => `모든 것: 팀, 가격, 페이지와 이름, 그리고 ${studio} 계정으로 Ruken 사용하기.`,
    edit: studio =>
      `${studio} 계정으로 Ruken을 사용해요: 팔로우, 좋아요, 저장, 알림함 읽기. 게임 변경은 소유자의 승인을 기다려요.`,
    numbers: studio => `통계를 볼 수 있어요. ${studio} 계정으로 Ruken을 사용할 수는 없어요.`,
  },
  did: {
    title: "팀이 한 일",
    way: "누가 무엇을 팔로우하고, 좋아하고, 저장하고, 바꿨는지",
    today: "오늘",
    yesterday: "어제",
    left: "팀을 나간 사람",
    follow: (who, whom) => `${by(who)} 팔로우함: ${whom}`,
    unfollow: (who, whom) => `${by(who)} 언팔로우함: ${whom}`,
    like: (who, game) => `${by(who)} 좋아함: ${game}`,
    unlike: (who, game) => `${by(who)} 좋아요를 취소함: ${game}`,
    save: (who, game) => `${by(who)} 저장함: ${game}`,
    unsave: (who, game) => `${by(who)} 저장에서 뺌: ${game}`,
    as: studio => `${studio} 계정으로`,
    only: studio => `소유자와 편집할 수 있는 사람만 볼 수 있어요. 다른 사람에게는 ${studio}만 보여요.`,
    empty: "아직 아무것도 없어요",
    emptyLine: "팀이 팔로우하고, 좋아하고, 저장하고, 바꾼 것이 여기에 나와요.",
  },
};
