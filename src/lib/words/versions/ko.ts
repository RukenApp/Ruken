import { countsIn } from "../counts.ts";
import { agoIn } from "../relative-time.ts";
import type { VersionWords } from "./shape.ts";

// How long ago comes in as whole days.
const count = countsIn("ko");
const connection = "Wi-Fi나 데이터를 확인하고 다시 시도해 주세요.";
const didntSend = "보내지 못했어요. " + connection;
const span = (days: number) =>
  days < 7
    ? count(days, { other: "#일" })
    : days < 30
      ? count(Math.floor(days / 7), { other: "#주" })
      : days < 365
        ? count(Math.floor(days / 30), { other: "#개월" })
        : count(Math.floor(days / 365), { other: "#년" });
const ago = (days: number) => (days < 1 ? "오늘" : `${span(days)} 전`);

export const words = {
  ago,
  zip: {
    computer: "내 컴퓨터에 있어요",
    hint: "index.html 파일이 들어 있는 .zip 파일을 올려 주세요.",
    limit: "500 MB까지예요. 웹 브라우저에서 시작돼야 해요.",
    pick: ".zip 파일 고르기",
    drop: "또는 여기에 끌어다 놓으세요",
    sending: (name: string) => `${name} 보내는 중`,
    progress: (sent: string, all: string) => `${all} 중 ${sent}`,
    opening: "여는 중…",
    stop: "중지",
    done: "보냈어요. 잘 시작돼요.",
    change: "바꾸기",
    another: "다른 파일 고르기",
    retry: "다시 시도",
    failed: "보내지 못했어요",
    failedLine: connection,
    big: (size: string) => `크기가 ${size}예요`,
    bigLine: "게임은 500 MB까지 받을 수 있어요. 더 작게 만든 다음 다시 골라 주세요.",
    refused: "이 .zip 파일은 쓸 수 없어요",
    noIndex: "안에 index.html 파일이 없어요. .zip 파일의 맨 위 폴더에 index.html 파일을 넣은 다음 다시 골라 주세요.",
    notZip: ".zip 으로 끝나는 파일을 골라 주세요.",
    broken: ".zip 파일을 열지 못했어요. 다시 만든 다음 다시 골라 주세요.",
    locked: ".zip 파일에 비밀번호가 걸려 있어요. 비밀번호 없이 만든 다음 다시 골라 주세요.",
    link: (path: string) => `${path}: 다른 파일로 연결된 링크예요. .zip 파일에 실제 파일을 넣은 다음 다시 골라 주세요.`,
    lfs: (path: string) =>
      `${path}: Git LFS에 저장된 파일이라 실제 파일이 .zip 안에 없어요. 실제 파일을 넣은 다음 다시 골라 주세요.`,
    expired: "보내는 데 너무 오래 걸렸어요. .zip 파일을 다시 골라 주세요.",
  },
  send: {
    title: "새 버전",
    line: "최신 파일을 보내 주세요. 새 버전의 검토가 끝날 때까지 플레이어는 지금 버전을 그대로 써요.",
    have: "플레이어의 지금 버전",
    newest: (label: string) => `GitHub의 최신 버전, ${label} 버전이 돼요`,
    ago: agoIn("ko", "방금"),
    noGit: (label: string) =>
      `연결된 GitHub가 없어요. index.html 파일이 들어 있는 .zip 파일을 올려 주세요. ${label} 버전이 돼요.`,
    git: "지금 GitHub가 응답하지 않아요. 그래도 최신 파일을 보낼 수 있어요.",
    post: "‘새 소식’에 올리기",
    postLine: "공개되면 게임 페이지에 이렇게 나와요:",
    change: "내용 바꾸기",
    postTitle: "제목",
    body: "새 소식",
    letters: (n: number, of: number) => `${n}/${of}자.`,
    send: "검토 요청하기",
    sending: "보내는 중…",
    retry: "다시 시도",
    failed: didntSend,
    needZip: "먼저 최신 파일이 든 .zip 파일을 골라 주세요.",
  },
  list: {
    title: "버전",
    line: "지금까지 보낸 모든 버전이에요. 해 보거나, 보내거나, 한 번만 눌러 이전 버전으로 돌아갈 수 있어요.",
    send: "최신 버전 보내기",
    tile: (label: string) => `플레이어의 지금 버전: ${label}`,
    tileNone: "새 버전을 보내거나 이전으로 돌아가기",
    named: (label: string, name: string) => `${label} · “${name}”`,
    first: (label: string) => `${label} · 첫 버전`,
    live: "공개 중",
    waiting: "검토 대기 중",
    waits: (days: number) => `${ago(days)} 보냄 · 검토 대기 중`,
    has: (days: number, size: string) =>
      days < 1 ? `플레이어가 쓰는 버전 · 오늘부터 · ${size}` : `플레이어가 쓰는 버전 · ${span(days)}째 · ${size}`,
    before: (days: number, size: string) => `${ago(days)} · ${size}`,
    unused: (days: number, size: string) => `${ago(days)} 보냄 · 플레이어에게 나간 적 없음 · ${size}`,
    sentBack: (days: number) => `수정 필요 · ${ago(days)}`,
    again: "다시 보내기",
    try: "해 보기",
    back: "이 버전으로 돌아가기",
    forward: "이 버전으로 넘어가기",
    one: "새 버전을 보내면 이전 버전이 여기에 표시돼서 되돌아갈 수 있어요.",
    note: "이전 버전으로 돌아가도 저장 데이터는 계속 쓸 수 있어요. 각 버전은 일 년 동안 보관해요.",
    askBack: (label: string) => `${label} 버전으로 돌아갈까요?`,
    askForward: (label: string) => `${label} 버전으로 넘어갈까요?`,
    ask: (label: string, from: string, back: boolean) =>
      `플레이어가 바로 ${label} 버전을 쓰게 돼요. 이미 검토한 버전이라 기다리지 않아요. 언제든 ${from} 버전으로 다시 ${back ? "넘어갈" : "돌아갈"} 수 있어요.`,
    yesBack: (label: string) => `${label} 버전으로 돌아가기`,
    yesForward: (label: string) => `${label} 버전으로 넘어가기`,
    keep: (label: string) => `${label} 버전 유지하기`,
    now: (label: string) => `플레이어가 다시 ${label} 버전을 써요.`,
    failedBack: (label: string) => `돌아가지 못했어요. 플레이어는 아직 ${label} 버전을 써요.`,
    failedForward: (label: string) => `넘어가지 못했어요. 플레이어는 아직 ${label} 버전을 써요.`,
  },
  notReady: "그 버전은 검토 없이 플레이어에게 다시 줄 수 없어요. 파일을 새 버전으로 보내 주세요.",
} satisfies VersionWords;
