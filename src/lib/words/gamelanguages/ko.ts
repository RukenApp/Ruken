import { countsIn } from "../counts.ts";
import type { LanguagesWords } from "./shape.ts";

// A language is always named as it calls itself: Français.
const count = countsIn("ko");

export const words = {
  locale: "ko",
  title: "언어",
  lede: "언어를 추가하면 플레이어가 자기 언어로 페이지를 볼 수 있어요.",
  add: "언어 추가",
  english: { name: "영어", line: "직접 쓴 글 · 페이지와 스토어", pill: "원문" },
  foot: { ai: "AI 번역은 직접 살펴본 뒤에만 표시돼요. 바꿀 때마다 다른 변경 사항처럼 검토해요.", own: "검토가 끝나야 플레이어에게 그 언어가 보여요. 바꿀 때마다 다른 변경 사항처럼 검토해요." },
  tile: (on: number, all: number) => all === 1 ? "더 많은 언어로 페이지 보여 주기" : `언어 ${all}개 중 ${on}개로 표시 중`,
  failed: "언어를 불러오지 못했어요", connection: "Wi-Fi나 데이터를 확인하고 다시 시도해 주세요.",
  gameOff: "게임이 Ruken에서 내려가 있어서 아무도 검토할 수 없어요. 먼저 게임을 다시 올려 주세요.",
  state: { draft: "작성 중", waiting: "검토 대기 중", sent_back: "수정 필요", live: "페이지에 표시 중" },
  row: {
    done: "모두 완료 · 직접 확인함", translating: "Ruken AI가 페이지를 번역하는 중…", look: "살펴보기", write: "쓰기",
    ai: (n: number) => count(n, { other: "AI가 번역함 · 살펴볼 줄 #개" }), blank: (n: number) => count(n, { other: "직접 쓸 줄 #개" }),
    aiFailed: (n: number) => count(n, { other: "Ruken AI가 끝내지 못했어요 · 직접 쓸 줄 #개" }), fresh: (n: number) => count(n, { other: "아직 이 언어로 없는 새 줄 #개" }),
    seen: "모두 직접 살펴봄", send: "모두 직접 살펴봄 · 검토를 요청해 주세요", back: "이유를 읽고 다시 보내 주세요",
  },
  card: {
    find: "언어 찾기", none: "그런 이름의 언어가 없어요. 다른 이름으로 찾아보세요.",
    line: { ai: "Ruken AI가 페이지를 번역해요. 플레이어가 보기 전에 직접 살펴봐 주세요.", own: "한 줄씩 직접 써 주세요. 플레이어가 보기 전에 Ruken이 검토해요." },
    yes: (name: string) => `${name} 추가`, pick: "언어 추가", busy: "추가하는 중",
  },
  look: {
    title: { ai: (name: string) => `${name} 살펴보기`, own: (name: string) => `${name} 쓰기` },
    ai: (done: number, all: number) => `Ruken AI가 쓴 글이에요. 어색한 곳을 고쳐 주세요. ${all}개 중 ${done}개 살펴봄.`,
    own: (done: number, all: number) => `플레이어가 말하듯이 한 줄씩 써 주세요. ${all}개 중 ${done}개 완료.`,
    live: (all: number) => count(all, { other: "페이지에 표시 중이에요. #개 줄을 모두 직접 살펴봤어요." }),
    liveNew: (n: number) => count(n, { other: "페이지에 표시 중이에요. 아직 새 줄 #개가 없어서 플레이어에게는 그 부분이 영어로 보여요." }),
    waiting: "검토를 기다리고 있어요. 끝나면 스튜디오 알림함으로 알려 드릴게요.",
    right: "괜찮아요", change: "바꾸기", write: "쓰기", wrote: "직접 씀", nothing: "아직 없어요", save: "저장", cancel: "취소", saving: "저장하는 중",
    says: (name: string, line: string) => `${name}: ${line}`,
    left: (n: number) => count(n, { other: "살펴볼 줄 #개 남음" }), leftOwn: (n: number) => count(n, { other: "쓸 줄 #개 남음" }), send: "검토 요청하기", sending: "보내는 중",
    sent: (name: string) => `보냈어요. 검토가 끝나면 플레이어에게 ${name} 페이지가 보여요.`, asked: "소유자의 승인을 기다리고 있어요. 아직 바꿀 수 있어요.",
    again: "나머지를 Ruken AI에 맡기기", aiFailed: "Ruken AI가 끝내지 못했어요. 빠진 줄을 직접 쓰거나 AI에 다시 맡겨 주세요.", why: "돌려보낸 이유",
  },
  off: {
    ask: (name: string) => `${name}: 페이지에서 뺄까요?`, button: (name: string) => `페이지에서 ${name} 빼기`,
    line: (name: string) => `언어가 ${name}인 플레이어에게는 페이지가 영어로 보여요. 쓴 글은 여기에 남아서 언제든 다시 추가할 수 있어요.`,
    yes: "빼기", keep: "그대로 두기", busy: "빼는 중", done: (name: string) => `${name}: 페이지에서 뺐어요`,
  },
  remove: { button: "이 언어 삭제", change: "변경 사항 삭제", line: "쓴 글을 되돌릴 수 없어요.", keep: "남겨 두기" },
  wrong: {
    missing: "게임에 아직 그 언어가 없어요.", pick: "목록에서 언어를 골라 주세요.", twice: (name: string) => `${name}: 이미 추가한 언어예요.`,
    nothing: "아직 번역할 글이 없어요. 먼저 게임을 소개해 주세요.", words: "일반 글자로 써 주세요.", empty: "먼저 이 줄을 써 주세요.",
    long: (most: number) => `${most}자까지 쓸 수 있어요.`, changed: "보는 동안 내용이 바뀌었어요. 페이지를 새로고침해 주세요.", nothingToSend: "보낼 변경 사항이 없어요. 먼저 내용을 바꿔 주세요.",
    left: (n: number) => count(n, { other: "살펴볼 줄이 #개 남았어요." }), notSent: "먼저 게임 검토를 요청해 주세요.", often: "오늘 Ruken AI가 이 게임을 많이 번역했어요. 직접 쓰거나 내일 다시 시도해 주세요.",
    noAi: "Ruken AI는 아직 번역하지 않아요. 한 줄씩 직접 써 주세요.", notOn: "그 언어는 페이지에 없어요.", onlyTakeOff: "삭제할 변경 사항이 없어요. 대신 페이지에서 언어를 빼 주세요.",
    failed: "안 됐어요. 다시 시도해 주세요.", gameOff: "게임이 Ruken에서 내려가 있어요. 먼저 다시 올려 주세요.",
  },
  // The check by a person at Ruken.
  check: {
    english: "영어", now: "플레이어에게 지금 보이는 글",
    ask: (name: string) => `한 줄씩 영어와 나란히 읽어 주세요. ${name} 번역이 영어와 같은 뜻이고 무례한 말이 없나요?`, count: (n: number) => count(n, { other: "확인할 줄 #개" }),
  },
} satisfies LanguagesWords;
