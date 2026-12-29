import { countsIn } from "../counts.ts";
import type { StudiosWords } from "./shape.ts";

const count = countsIn("ko");
const people = (n: number) => n === 1 ? "혼자" : count(n, { other: "#명" });
const games = (n: number) => count(n, { other: "게임 #개" });

export const words = {
  locale: "ko",
  role: { owner: "소유자", edit: "편집 가능", numbers: "통계 보기 가능" },
  roleLine: {
    owner: "팀, 가격, Ruken에서 게임 내리기까지 모두 할 수 있어요.",
    edit: "게임 페이지, 클립, 소식, 업적, 토론을 다뤄요. 바꿀 때마다 검토하기 전에 소유자가 승인해요. 팀, 가격, 게임 내리기는 할 수 없어요.",
    numbers: "통계와 리뷰만 봐요. 아무것도 바꿀 수 없어요.",
  },
  /** The way to the team, on Your games. */
  tile: { own: "내 개인 스튜디오", team: (role: string) => `${role} · 팀과 설정`, switch: "내 스튜디오 목록", yours: "지금 작업 중인 곳" },
  numbersOnly: "여기서는 통계를 볼 수 있어요. 게임을 누르면 통계와 리뷰가 나와요. 아무것도 바꿀 수 없어요.",
  notLive: "아직 공개되지 않아서 볼 수 있는 통계나 리뷰가 없어요.",
  noGames: "아직 게임이 없어요. 게임은 소유자가 추가해요.",
  switch: {
    title: "내 스튜디오 목록", line: "작업할 스튜디오를 골라 주세요.", own: "혼자", row: (role: string, n: number) => `${role} · ${games(n)}`,
    now: "지금 여기서 작업 중이에요", start: "새 스튜디오 만들기", team: (studio: string) => `${studio} 팀`,
  },
  /** A studio Ruken paused, for its team. */
  paused: {
    title: (studio: string) => `${studio}: 정지된 스튜디오예요`, closed: (studio: string) => `${studio}: 폐쇄된 스튜디오예요`, row: (role: string) => `${role} · Ruken이 정지함`,
    askOwner: "이유는 소유자가 알고 있어요.", stays: "게임은 그대로 남아 있어요. 스튜디오는 저절로 다시 열려요.", leaveLine: "스튜디오가 다시 열리면 소유자가 다시 초대할 수 있어요.",
    until: (day: string) => `${day}까지예요.`, forGood: "영구적으로 폐쇄됐어요.", why: "이유",
    reasons: {
      hateful: "악의적이거나 혐오스러운 행동", sexual: "성적인 내용", scam: "사기 또는 다른 사람의 정보 빼내기", copied: "다른 사람의 작품 베끼기",
      harassment: "누군가를 괴롭힘", fraud: "부정행위", threats: "협박", other: "규칙 위반",
    },
    asked: "다시 살펴볼게요. 곧 알려 드릴게요.", kept: "다시 살펴봤어요. 결정은 그대로예요.", help: "도움받기",
  },
  start: {
    title: "스튜디오 이름이 뭔가요?", line: "새 스튜디오에는 따로 페이지, 게임, 팀이 생겨요. 내 페이지와 게임은 그대로 있어요.",
    name: "스튜디오 이름", address: "스튜디오 주소", hint: (handle: string) => `스튜디오 페이지: ruken.io/@${handle || "..."}`,
    go: "스튜디오 만들기", busy: "만드는 중", young: "18세가 되면 스튜디오를 만들 수 있어요. 그 전에는 친구의 스튜디오에 초대받을 수 있어요.",
  },
  team: {
    title: (studio: string) => `${studio} 팀`, count: people, back: "내 게임", you: (name: string) => `${name} (나)`,
    shown: "페이지에 표시됨", hidden: "페이지에서 숨김", show: "스튜디오 페이지에 나를 표시하기", young: "18세 미만일 때는 스튜디오 페이지에 표시되지 않아요.",
    invite: "초대하기", waiting: (role: string) => `${role} · 수락 대기 중`, takeBack: "초대 취소", takeBackOf: (name: string) => `${name} 님 초대 취소`,
    change: (name: string) => `${name} 님의 권한 바꾸기`, who: "누가 무엇을 할 수 있나요", page: "스튜디오 페이지",
    money: "팀에 있어도 누구의 수익 몫도 바뀌지 않아요.", leave: (studio: string) => `${studio} 나가기`,
  },
  invite: {
    title: (studio: string) => `${studio}에 초대하기`, address: "상대의 Ruken 이름 또는 링크", example: "leo 또는 ruken.io/@leo", role: "할 수 있는 일",
    go: "초대 보내기", busy: "보내는 중", sent: (name: string) => `${name} 님에게 초대를 보냈어요`, back: (name: string) => `${name} 님 초대를 취소했어요`,
  },
  change: {
    title: (name: string) => `${name} 님이 할 수 있는 일`, save: "저장", busy: "저장하는 중", remove: (name: string) => `팀에서 ${name} 님 내보내기`,
    owner: (name: string) => `${name} 님을 소유자로 만들까요?`, ownerLine: (name: string) => `그러면 ${name} 님이 가격과 팀을 바꾸고 Ruken에서 게임을 내릴 수 있어요. 언제든 다시 바꿀 수 있어요.`,
    ownerYes: "소유자로 만들기", keep: "그대로 두기",
    removeAsk: (name: string) => `팀에서 ${name} 님을 내보낼까요?`, removeLine: (name: string) => `${name} 님은 더 이상 스튜디오의 게임을 열 수 없어요. ${name} 님이 만든 것은 그대로 남아요.`, removeYes: "내보내기",
    saved: { owner: (name: string) => `이제 ${name} 님은 소유자예요`, edit: (name: string) => `이제 ${name} 님이 편집할 수 있어요`, numbers: (name: string) => `이제 ${name} 님은 통계만 볼 수 있어요` }, removed: (name: string) => `${name} 님을 팀에서 내보냈어요`,
    notOwner: "지금은 이 사람을 소유자로 만들 수 없어요.", notEditor: "지금은 통계만 볼 수 있는 사람이에요.",
  },
  leave: {
    ask: (studio: string) => `${studio} 스튜디오에서 나갈까요?`, line: "더 이상 스튜디오의 게임을 열 수 없어요. 소유자가 다시 초대할 수 있어요.", yes: "나가기", stay: "팀에 남기",
    who: (studio: string) => `${studio} 스튜디오를 누가 이어받나요?`, whoLine: "소유자가 나뿐이라서, 떠나면 누군가 게임을 돌봐야 해요. 그 사람은 바로 소유자가 되고, 본인에게도 알려요.",
    heir: "소유자가 돼요. 모든 것이 그대로 유지돼요.",
    keep: "게임을 Ruken에 맡기기", keepLine: "스튜디오는 문을 닫아요. 게임은 Ruken이 계속 올려 두어서, 플레이어의 저장 데이터와 구매한 것이 그대로 남아요.",
    off: "Ruken에서 게임 내리기", offLine: "스튜디오는 문을 닫아요. 플레이어가 더 이상 게임을 찾거나 플레이할 수 없어요.",
    go: (name: string) => `${name} 님을 소유자로 만들고 나가기`, busy: "나가는 중", next: "다음",
    sure: (studio: string) => `${studio} 스튜디오를 영원히 닫을까요?`, sureKeep: "페이지와 팀이 사라지고, 게임은 Ruken이 돌봐요. 아무도 되돌릴 수 없어요.", sureOff: "페이지, 팀, 게임이 모두 사라져요. 아무도 되돌릴 수 없어요.", sureYes: "닫기",
  },
  join: {
    title: (by: string, studio: string) => `${by} 님이 ${studio} 팀에 초대했어요`,
    as: { owner: "소유자가 돼요. 팀, 가격, Ruken에서 게임 내리기까지 모두 바꿀 수 있어요.",
      edit: "편집할 수 있어요. 게임 페이지, 클립, 소식, 업적, 토론을 바꾸면, Ruken이 검토하기 전에 소유자가 하나씩 승인해요.",
      numbers: "스튜디오의 통계와 리뷰를 볼 수 있어요. 아무것도 바꿀 수 없어요." },
    seen: "이름과 사진이 스튜디오 페이지에 표시돼요. 언제든 끌 수 있어요.", seenYoung: "팀은 내 이름을 볼 수 있어요. 18세 미만일 때는 스튜디오 페이지에 표시되지 않아요.",
    yes: (studio: string) => `${studio} 팀에 들어가기`, no: "괜찮아요", busy: "들어가는 중",
    gone: "취소된 초대예요", goneLine: "실수인 것 같다면 초대를 보낸 사람에게 물어보세요.", inbox: "알림함으로 돌아가기", inboxName: "알림함",
  },
  notice: {
    asked: (by: string, studio: string) => `${by} 님이 ${studio} 팀에 초대했어요`, askedLine: "거기서 무엇을 할 수 있는지 보세요",
    handed: (studio: string) => `이제 ${studio} 소유자예요`, handedLine: "거기서 모든 것을 바꿀 수 있어요.",
    held: (studio: string) => `Ruken이 ${studio} 스튜디오를 정지했어요`, back: (studio: string) => `${studio} 스튜디오가 다시 열렸어요`, warned: (studio: string) => `${studio} 스튜디오가 경고를 받았어요`,
    joined: (name: string) => `${name} 님이 팀에 들어왔어요`,
  },
  wrong: {
    name: "이름을 1~40자로 써 주세요.", handle: "영문 소문자나 숫자로 3~30자를 써 주세요.", taken: "이미 쓰는 주소예요. 다른 주소를 써 보세요.",
    most: "한 사람이 가질 수 있는 스튜디오 수를 다 채웠어요.", young: "18세 이상이어야 할 수 있어요.",
    person: "그 이름으로는 초대할 수 없어요. 철자를 확인하거나 상대의 ruken.io 링크를 물어보세요.", notOwner: "지금은 이 사람을 소유자로 만들 수 없어요.", notEditor: "지금은 통계만 볼 수 있는 사람이에요.",
    member: "이미 팀에 있는 사람이에요.", asked: "이미 초대했어요. 상대의 수락을 기다리고 있어요.", full: "팀이 다 찼어요.",
    last: "먼저 누가 이어받을지 골라 주세요.", gone: "보는 동안 내용이 바뀌었어요. 페이지를 새로고침해 주세요.", many: "한꺼번에 너무 많이 했어요. 한참 기다렸다가 다시 시도해 주세요.",
    failed: "처리되지 않았어요. Wi-Fi나 데이터를 확인하고 다시 시도해 주세요.", signedOut: "로그아웃됐어요. 로그인하고 다시 시도해 주세요.",
  },
  cli: {
    ownStudio: "지금은 팀이 없는 내 개인 스튜디오예요. 다른 스튜디오를 보려면 다음을 실행하세요: npx @ruken/cli studios", noStudio: "그 이름의 스튜디오에서는 작업할 수 없어요. 내 스튜디오를 보려면 다음을 실행하세요: npx @ruken/cli studios",
    noInvite: "그 스튜디오에서 온 초대가 없어요. 받은 초대를 보려면 다음을 실행하세요: npx @ruken/cli invites", noMember: "팀에 그런 이름의 사람이 없거나, 여기서는 바꿀 수 없어요.",
    badRole: "초대한 사람은 통계를 보거나 편집할 수 있어요. 소유자로 만들려면 ruken.io 에서 해 주세요.",
    numbersOnly: "이 스튜디오에서는 통계만 볼 수 있어요. 바꾸려면 소유자에게 부탁하세요.", ownerOnly: "이 스튜디오에서는 할 수 없어요. 소유자에게 부탁하세요.",
  },
} satisfies StudiosWords;
