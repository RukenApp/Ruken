import { countsIn } from "../counts.ts";
import { agoIn } from "../relative-time.ts";
import type { HistoryWords } from "./shape.ts";

// src/features/studio/history/told.ts puts who did it, a space and what they did in one line. Each `did` starts with a dot, so the
// line reads "Leo · Moss Runner 소개 변경" and the name needs no particle. Every `change` ends in 변경, and `undo.ask` counts on that.
const count = countsIn("ko");
const extra = (name: string) => name || "추가 콘텐츠";

export const words = {
  locale: "ko", ago: agoIn("ko", "방금"),
  /** The studio's own page, with its rooms beside Your games. */
  rooms: {
    back: "내 게임", studio: (people: number, games: number) => `내 스튜디오 · ${people === 1 ? "혼자" : count(people, { other: "#명" })} · ${count(games, { other: "게임 #개" })}`,
    tile: "내 스튜디오", tileLine: "팀, 도우미, 기록", tileOwn: "AI 도우미, 키, 기록", team: "팀", start: "지금은 혼자 · 팀 스튜디오 만들기",
    asked: (names: string, n: number) => n ? names + count(n, { other: " · 초대 #건 대기 중" }) : names,
    helpers: "AI 도우미와 키", keys: (n: number) => n === 0 ? "아직 키가 없어요" : count(n, { other: "키 #개" }), github: "GitHub에서 가져오는 버전", history: "기록", historyLine: "누가 무엇을 바꿨는지",
  },
  page: {
    title: "기록", lede: "누군가 게임에서 바꾼 내용이 최신순으로 나와요. 대부분은 소유자가 되돌릴 수 있어요.", ledeOwn: "게임에서 바뀐 내용이 최신순으로 나와요. 대부분은 되돌릴 수 있어요.",
    kept: "바뀐 내용은 하나하나 일 년 동안 보관해요. 언어와 플레이어가 고르는 버전은 아직 여기에 없어요.", empty: "아직 바뀐 것이 없어요", emptyLine: "나나 팀이 바꾼 내용이 여기에 표시돼요.", emptyOwn: "내가 바꾼 내용이 여기에 표시돼요.",
    see: "보기", undo: "되돌리기", undone: "되돌림", more: "더 보기", moreFailed: "불러오지 못했어요. Wi-Fi나 데이터를 확인하고 다시 시도해 주세요.",
    seeOf: (title: string) => `보기: ${title}`, undoOf: (title: string) => `되돌리기: ${title}`,
  },
  who: { you: "나", left: "팀을 떠난 사람", yours: "내 AI 도우미", of: (name: string) => `${name} 님의 AI 도우미`, using: (key: string) => `“${key}” 사용`, github: "GitHub" },
  parts: {
    name: "이름", one_line: "한 줄 소개", about: "소개", kind: "게임 종류", facts: "게임 정보", other_websites: "웹사이트", files: "게임 파일", age_rating: "이용 연령",
    release: "출시일", page_look: "페이지 색상", banner: "배너", clips: "클립", pictures: "사진",
  },
  did: {
    part: (game: string, part: string) => `· ${game} ${part} 변경`, noBanner: (game: string) => `· ${game} 페이지에서 배너 뺌`,
    news: { added: (title: string) => `· “${title}” 소식 작성`, changed: (title: string) => `· “${title}” 소식 수정`, gone: (title: string) => `· “${title}” 소식 삭제` },
    extra: {
      added: (name: string) => `· 스토어에 ${extra(name)} 추가`, changed: (name: string) => `· ${extra(name)} 수정`, price: (name: string) => `· ${extra(name)} 가격 변경`,
      gone: (name: string) => `· ${extra(name)} 삭제`, off: (name: string) => `· 스토어에서 ${name} 내림`, on: (name: string) => `· 스토어에 ${name} 다시 올림`,
    },
    award: { added: (name: string) => `· “${name}” 업적 추가`, changed: (name: string) => `· “${name}” 업적 수정`, gone: (name: string) => `· “${name}” 업적 삭제`, off: (name: string) => `· “${name}” 업적 마감` },
    sent: (version: string | null, game: string) => version ? `· ${game} ${version} 버전 보냄` : `· ${game} 검토 요청`,
    used: (version: string, back: boolean) => `· ${version} 버전으로 ${back ? "돌아감" : "넘어감"}`,
    state: { draft: (game: string) => `· ${game} 추가`, taken_off: (game: string) => `· Ruken에서 ${game} 내림`, live: (game: string) => `· Ruken에 ${game} 다시 올림`, thrown_away: (game: string) => `· ${game} 삭제` },
    joined: "· 팀에 들어옴", undid: (whose: string, what: string) => `· ${whose} ${what} 되돌림`, yourOwn: "내", their: (name: string) => `${name} 님의`, nobodys: "이",
    change: { extra: (name: string) => `${extra(name)} 변경`, price: (name: string) => `${extra(name)} 가격 변경`, award: (name: string) => `“${name}” 변경`, news: (title: string) => `“${title}” 변경`, part: (part: string) => `${part} 변경` },
  },
  line: {
    ok: (who: string) => who === "나" ? "내가 승인함" : `${who} 님이 승인함`, checked: "Ruken이 검토함", waits: "아직 플레이어에게 나가지 않음", role: (role: string) => role, team: "‘팀’에서 바꿀 수 있어요",
    arrow: (before: string, after: string) => `${before} → ${after}`,
  },
  seen: { before: "이전", after: "이후", empty: "아직 없어요", gone: "삭제됨", done: "완료", game: "게임", inStore: "스토어에 있음", outOfStore: "스토어에서 내림", title: (change: string) => change, name: "이름", words: "내용", price: "가격", lastDay: "마지막 날", how: "달성 방법", secret: "비밀", yes: "네", no: "아니요", update: "소식", colours: "색상과 제목 글꼴", own: "Ruken 기본 색상" },
  undo: {
    ask: (change: string) => `${change}을 되돌릴까요?`, now: "이전 내용이 바로 플레이어에게 보여요. 되돌릴 때는 검토가 필요 없어요. 팀은 기록에서 볼 수 있어요.",
    nowOwn: "이전 내용이 바로 플레이어에게 보여요. 되돌릴 때는 검토가 필요 없어요.",
    unsent: "이 변경은 플레이어에게 나간 적이 없어서 플레이어에게는 달라지는 것이 없어요.", check: "검토를 요청할 때까지 이전 내용은 게임에서 기다려요. 그때까지 플레이어에게는 지금 내용이 보여요.",
    yes: "되돌리기", keep: "그대로 두기", busy: "되돌리는 중", failed: "되돌리지 못했어요. Wi-Fi나 데이터를 확인하고 다시 시도해 주세요.",
    done: "이전 내용으로 돌아갔어요.", waits: "이전 내용으로 돌아갔어요. 게임 화면에서 검토를 요청해 주세요.",
  },
  wrong: {
    newer: "그 뒤에 다시 바뀌어서 여기서는 되돌릴 수 없어요. 가장 최근 변경을 먼저 되돌리거나, 게임에서 직접 바꿔 주세요.",
    sendYourself: "이 키는 게임을 바꿀 수는 있지만 검토를 요청할 수는 없어요. 스튜디오에서 바뀐 내용을 살펴본 다음 거기에서 보내 주세요.", many: "잠시 기다렸다가 다시 시도해 주세요.", closed: "찾을 수 없어요.",
  },
  cli: { row: (id: number | null, title: string, line: string, undo: boolean) => `${id === null ? "" : `#${id} `}${title}\n    ${line}${undo ? " · 되돌릴 수 있음" : ""}`, none: "아직 바뀐 것이 없어요.", undone: "이전 내용으로 돌아갔어요. 플레이어에게 이미 나간 변경이라면 게임 검토를 요청해 주세요." },
} satisfies HistoryWords;
