import { countsIn } from "../counts.ts";
import type { ChangesWords } from "./shape.ts";

const count = countsIn("ko");
const who = (name: string | null) => (name === null ? "누군가" : `${name} 님이`);
const NEEDS = "소유자의 승인을 기다리고 있어요";

export const words = {
  locale: "ko",
  /** Who changed it. Null is someone who left the team. */
  title: {
    page: (name: string | null, game: string) => `${who(name)} ${game} 페이지를 수정했어요`,
    first: (name: string | null, game: string) => `${who(name)} ${game} 검토를 요청하고 싶어 해요`,
    /** Nobody asked, or an Owner sent it back already. */
    new: (game: string) => `${game}의 바뀐 내용`,
    award: (name: string | null, award: string, game: string) => `${who(name)} ${game}에 “${award}” 업적을 썼어요`,
    language: (name: string | null, language: string, game: string) =>
      `${who(name)} ${game}에 언어를 추가했어요: ${language}`,
  },
  needs: "검토하려면 먼저 내 승인이 필요해요.",
  needsLine: "검토하려면 먼저 소유자의 승인이 필요해요",
  look: "살펴보기",
  page: {
    lede: "내용을 살펴봐 주세요. 승인하면 플레이어가 보기 전에 Ruken이 검토해요.",
    back: "내 게임",
    yes: "네, 검토를 요청해요",
    busy: "보내는 중",
    no: (name: string | null) => (name === null ? "돌려보내기" : `${name} 님에게 돌려보내기`),
    before: "이전",
    nothing: "이전 (빠진 것 없음)",
    change: (name: string | null) => (name === null ? "바뀐 내용" : `${name} 님이 바꾼 내용`),
    empty: "아직 없어요",
    pictures: (n: number) => count(n, { other: "새 사진 #개" }),
    clips: (n: number) => count(n, { other: "새 클립 #개" }),
    allPictures: "사진",
    allClips: "클립",
    noPicture: "이제 사진이 없어요",
    tells: "공개되면 팔로워에게 알려요.",
    files: "새 게임 파일",
    clip: (n: number) => `클립 ${n}`,
    see: (n: number) => `사진 ${n}`,
    banner: "배너 사진",
    colours: "색상과 제목 글꼴",
    post: (title: string) => `소식: ${title}`,
    getting: "이 클립은 아직 볼 준비가 안 됐어요.",
    deal: "먼저 제작자 계약에 동의해 주세요",
    failed: "처리되지 않았어요. Wi-Fi나 데이터를 확인하고 다시 시도해 주세요.",
  },
  sendBack: {
    title: (name: string | null) => (name === null ? "돌려보낼까요?" : `${name} 님에게 돌려보낼까요?`),
    line: (name: string | null) =>
      name === null
        ? "무엇을 바꿔야 하는지 적어 주세요. 팀이 게임에서 볼 수 있어요."
        : `${name} 님에게 무엇을 바꿔야 하는지 알려 주세요. ${name} 님의 스튜디오 알림함에 표시돼요.`,
    label: "무엇을 바꿔야 하나요?",
    letters: (n: number, most: number) => `${n}/${most}자`,
    yes: "돌려보내기",
    busy: "보내는 중",
    done: (name: string | null) =>
      name === null
        ? "돌려보냈어요."
        : `${name} 님에게 돌려보냈어요. ${name} 님은 스튜디오 알림함에서 이유를 볼 수 있어요.`,
    /** In a team that sends no notes: for the Owner, and what whoever asked reads in place of one. */
    quiet: "이 팀에서는 메모를 보낼 수 없어요. 무엇을 바꿔야 하는지 직접 알려 주세요.",
    instead: "이 팀에서는 메모를 보낼 수 없어요. 무엇을 바꿔야 하는지 소유자에게 물어보세요.",
  },
  sent: "검토를 요청했어요. 스튜디오 알림함으로 알려 드릴게요.",
  /** For whoever changed it, on the game. */
  mine: {
    ask: "소유자에게 승인 요청하기",
    again: "다시 요청하기",
    asked: `${NEEDS}. 아직 바꿀 수 있어요.`,
    unasked: "플레이어에게는 아직 이전 버전이 보여요. 다 했으면 소유자에게 요청해 주세요.",
    by: (name: string) => `${name} 님이 수정함`,
    back: (name: string | null) => (name === null ? "소유자가 돌려보냈어요" : `${name} 님이 돌려보냈어요`),
    files: "게임 파일과 게임이 쓰는 웹사이트는 소유자가 추가해요.",
    checking: "지금 Ruken이 검토하고 있어요. 끝나면 다시 바꿀 수 있어요.",
    draftAsked: NEEDS,
    awardAsked: `${NEEDS}. 아직 바꿀 수 있어요.`,
    up: "플레이어에게 이미 보이는 것은 소유자가 뺄 수 있어요.",
    unsent: "저장했어요. 다른 변경 사항과 함께 기다리고 있어요. 스튜디오의 게임 화면에서 보내 주세요.",
    saved: "저장했어요. 스튜디오의 게임 화면에서 소유자에게 승인을 요청해 주세요.",
  },
  // `what` is one of the three after it: `page`, `award` or `language`.
  inbox: {
    back: (name: string | null, what: string) =>
      name === null ? `수정 필요: ${what}` : `${name} 님이 돌려보냄: ${what}`,
    page: (game: string) => `${game} 페이지`,
    award: (award: string) => `“${award}”`,
    language: (language: string, game: string) => `${game}의 ${language} 번역`,
  },
  yourGames:
    "여기서 편집할 수 있어요. 게임 페이지, 클립, 소식, 업적, 언어, 토론을 바꾸면 소유자가 하나씩 승인해요. 게임은 소유자만 추가할 수 있어요.",
  wrong: {
    owner: "소유자만 할 수 있어요.",
    checking: "지금 Ruken이 검토하고 있어요. 끝나면 다시 바꿀 수 있어요.",
    up: "플레이어에게 이미 보여요. 소유자에게 빼 달라고 해 주세요.",
    changed: "보는 동안 내용이 바뀌었어요. 다시 살펴봐 주세요.",
    why: "무엇을 바꿔야 하는지 적어 주세요.",
    long: "300자까지 쓸 수 있어요.",
    gone: "지금은 여기에 소유자의 승인이 필요한 것이 없어요.",
    off: "소유자가 이 게임을 Ruken에서 내려서, 지금은 소유자만 바꿀 수 있어요.",
    left: "이제 이 게임을 바꿀 수 없어요.",
    award: "스튜디오에서 내용을 살펴본 다음 거기에서 보내 주세요.",
    look: "다른 팀원도 이 게임을 바꿨어요. 스튜디오에서 게임의 바뀐 내용을 살펴본 다음 거기에서 보내 주세요.",
  },
  cli: {
    ok: (game: string) => `${game} 검토를 요청했어요.`,
    back: "돌려보냈어요.",
    none: "이 스튜디오에는 소유자의 승인이 필요한 것이 없어요.",
    ownStudio: "지금은 내 개인 스튜디오라서 소유자의 승인이 필요한 것이 없어요.",
  },
} satisfies ChangesWords;
