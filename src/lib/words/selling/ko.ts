import { countsIn } from "../counts.ts";
import type { SellingWords } from "./shape.ts";

const count = countsIn("ko");
const connection = "Wi-Fi나 데이터를 확인하고 다시 시도해 주세요.";
const change = "바꾸기";
const checked = "바꾼 내용은 플레이어에게 보이기 전에 검토해요.";
const send = "검토 요청하기";
const asked = "검토가 끝나면 스튜디오 알림함으로 알려 드릴게요.";
const letters = (used: number, most: number) => `${most}자 중 ${used}자.`;
const step = (now: number, all: number) => `질문 ${all}개 중 ${now}번째`;
const waits = (n: number) => n ? ` · 검토 대기 중 ${n}개` : "";

export const words = {
  copy: "복사", change, connection, back: "뒤로", next: "다음", later: "나중에 마저 하기", send, letters, step,
  failed: "안 됐어요. 다시 시도해 주세요.", missing: "여기에 없어요.", wait: "1분 기다렸다가 다시 시도해 주세요.",
  state: {
    draft: "작성 중", waiting: "검토 대기 중", sent_back: "수정 필요", live: "공개 중", retired: "마감됨",
    in_store: "스토어에 있음", over: "시즌 종료", off: "스토어에서 내림",
  },
  goOn: (question: number) => `${question}번 질문부터 계속하기`,
  store: {
    title: "스토어", add: "추가 콘텐츠 만들기",
    line: (game: string) => `플레이어가 ${game}에서 살 수 있는 것들이에요. 언제든 스토어에서 내릴 수 있고, 산 사람은 모두 계속 가질 수 있어요.`,
    empty: "아직 스토어에 아무것도 없어요", emptyLine: "추가 레벨, 새 모드, 시즌 패스를 팔아 보세요. 플레이어는 한 번만 사면 계속 가질 수 있어요.",
    tile: (selling: number, waiting: number) => `스토어에 ${selling}개${waits(waiting)}`,
    noRefunds: "플레이어는 추가 콘텐츠를 환불받을 수 없어서, 스토어에 올리기 전에 하나하나 검토해요.",
    notOpen: "구매가 열리면 플레이어에게 스토어가 보여요.", ruken: "신고를 살펴보는 동안 스토어가 꺼져 있어요.",
    gameOff: "게임이 Ruken에서 내려가 있어서 스토어도 꺼져 있어요. 먼저 게임을 다시 올려 주세요.",
    failed: "스토어를 불러오지 못했어요", sold: (shown: string) => `${shown}개 판매`, yours: (amount: string) => `수수료를 빼고 ${amount} 받아요`, fresh: "신규", unnamed: "아직 이름 없음", full: "게임 하나에 추가 콘텐츠를 20개까지 넣을 수 있어요.",
    until: (day: string) => `${day}까지`,
  },
  kinds: {
    keep: { name: "영구 소장", line: "레벨, 모드, 모자 같은 것. 한 번 사면 영원히 플레이어의 것이에요." },
    pass: { name: "시즌 패스", line: "정한 날까지 추가하는 모든 것. 한 번만 사고, 자동으로 갱신되지 않아요." },
  },
  extra: {
    kind: "무엇을 파나요?", untilWhen: "언제까지인가요?", otherDay: "다른 날",
    passLine: (day: string) => `${day}까지 추가하는 모든 것이 패스에 들어가요. 그날이 지나도 산 사람은 전부 계속 가질 수 있어요.`,
    name: "이름이 뭔가요?", nameHint: "스토어에서 플레이어에게 보이는 이름이에요.", code: "코드:",
    says: "플레이어는 무엇을 받나요?", picture: "사진 추가", newPicture: "사진 바꾸기", noPicture: "사진 빼기", none: "사진 없음",
    price: (name: string) => `얼마에 팔까요? (${name})`, youGet: (cut: string) => `약 ${cut} 받아요`,
    cut: (cut: string, price: string) =>
      `${price}에 팔릴 때마다 약 ${cut} 받아요. 카드 수수료와 세금을 먼저 빼고, 남은 돈의 70%를 가져요. 가격은 나중에 바꿀 수 있어요.`,
    last: "확인하고 보내기", lastLine: "플레이어는 추가 콘텐츠를 환불받을 수 없어서, 스토어에 올리기 전에 잘 작동하는지 사람이 확인해요.",
    rows: { kind: "종류", name: "이름", says: "플레이어가 받는 것", picture: "사진", price: "가격", lastDay: "마지막 날" },
    waiting: (name: string) => `${name}: 검토 대기 중이에요`, asked, toStore: "스토어로 돌아가기", checked, sentBack: "돌려보낸 이유", change: "바꾼 내용",
    off: "스토어에서 내리기", offAsk: (name: string) => `${name}: 스토어에서 내릴까요?`, offYes: "내리기", offNo: "그대로 두기",
    offLine: (n: number) => "이제 새로 살 수 없어요. " + (n === 0 ? "" : count(n, { other: "이미 산 #명은 계속 가질 수 있어요. " })) + "언제든 다시 올릴 수 있어요.",
    offDone: (name: string) => `${name}: 스토어에서 내렸어요.`, on: "스토어에 다시 올리기",
    remove: "이 추가 콘텐츠 삭제", removeAsk: "이 추가 콘텐츠를 삭제할까요?", removeChange: "바꾼 내용 삭제", removeChangeAsk: "바꾼 내용을 삭제할까요?",
  },
  wrong: {
    kind: "무엇을 파는지 골라 주세요.", lastDay: "오늘부터 1년 안의 날짜를 골라 주세요.", name: "이름을 1~40자로 써 주세요.",
    code: "코드에는 영문 소문자, 숫자, 하이픈을 40자까지 쓸 수 있어요.", codeUsed: "게임에서 이미 쓰는 코드예요. 다른 이름이나 코드를 골라 주세요.",
    noCode: "이 이름에는 코드로 만들 영문자(A~Z)나 숫자가 없어요. frog-island 처럼 코드를 직접 정해 주세요.",
    codeSent: "게임에서 쓰고 있을 수 있어서, 검토를 요청한 뒤에는 코드를 바꿀 수 없어요.",
    says: "플레이어가 무엇을 받는지 300자 안으로 써 주세요.", price: (prices: string) => `다음 가격 중에서 골라 주세요: ${prices}.`,
    noChange: "삭제할 변경 사항이 없어요. 이 추가 콘텐츠를 스토어에서 내리려면 take-off 명령을 쓰세요.",
    onlyRetire: "삭제할 변경 사항이 없어요. 공개된 적이 있는 업적은 삭제할 수 없고, 마감만 할 수 있어요.",
    notOut: "아직 아무도 달성할 수 없는 업적이니 대신 삭제해 주세요.", retired: "마감된 업적이라 바꿀 수 없어요.",
    how: "달성 방법을 80자 안으로 써 주세요.", secret: "플레이어가 달성할 때까지 비밀인가요? 네 또는 아니요로 답해 주세요.",
    unfinished: "먼저 모든 질문에 답해 주세요.", nothingToSend: "보낼 변경 사항이 없어요. 먼저 바꿔 주세요.", notSent: "먼저 게임 검토를 요청해 주세요.",
    changed: "보는 동안 내용이 바뀌었어요. 페이지를 새로고침해 주세요.",
  },
  achievements: {
    title: "업적", add: "업적 추가", starting: "새 업적", line: "플레이어가 업적을 달성하면 게임이 Ruken에 알려요. 코드를 게임에 복사해 넣으세요.",
    empty: "아직 업적이 없어요", emptyLine: "“동전 100개 모으기”처럼 플레이어에게 목표를 만들어 주세요. 달성하면 게임이 Ruken에 알려요.",
    closed: "아직 업적 검토를 요청할 수 없어요. 만든 것은 저장되어 있어요.",
    gameOff: "게임이 Ruken에서 내려가 있어서 아무도 검토할 수 없어요. 먼저 게임을 다시 올려 주세요.",
    tile: (live: number, waiting: number) => `공개 중 ${live}개${waits(waiting)}`,
    full: "게임 하나에 업적을 100개까지 넣을 수 있어요. 마감된 업적은 세지 않아요.", failed: "업적을 불러오지 못했어요", have: "달성", fresh: "신규", secret: (name: string) => `비밀: ${name}`,
    secretLine: "플레이어가 달성할 때까지 숨겨요", kept: "달성한 플레이어에게는 그대로 남아요", how: "게임이 Ruken에 알리는 방법",
    name: "이름이 뭔가요?", code: "코드:", codeLine: "플레이어가 달성하면 게임이 이 코드를 보내요.",
    earn: (name: string) => `플레이어가 “${name}” 업적을 어떻게 달성하나요?`, earnHint: "이름 아래에 플레이어에게 보여요.",
    hide: (name: string) => `플레이어가 달성할 때까지 “${name}” 업적을 비밀로 할까요?`, hideYes: "네, 비밀로 할게요",
    hideYesLine: "달성하기 전까지는 플레이어에게 “숨겨진 업적”이라고 보여요.", hideNo: "아니요, 보여 줄게요", hideNoLine: "플레이어에게 이름과 달성 방법이 보여요.",
    share: (percent: string) => `플레이어의 ${percent}가 달성했어요.`, rows: { name: "이름", how: "달성 방법", secret: "비밀", code: "코드" },
    isSecret: "네, 플레이어가 달성할 때까지", isShown: "아니요, 플레이어에게 보여요", checked, asked, waiting: (name: string) => `${name}: 검토 대기 중이에요`,
    retire: "이 업적 마감하기", retireAsk: (name: string) => `${name} 업적을 마감할까요?`,
    retireLine: "달성한 플레이어에게는 그대로 남아요. 이제 새로 달성할 수 없고, 되돌릴 수도 없어요.", retireChange: "이 업적에서 바꾼 내용도 삭제돼요.", retireYes: "마감하기", retireNo: "그대로 두기",
    toRoom: "업적으로 돌아가기", remove: "이 업적 삭제", removeAsk: "이 업적을 삭제할까요?", removeChange: "바꾼 내용 삭제", removeChangeAsk: "바꾼 내용을 삭제할까요?",
  },
  kit: {
    title: "Ruken 키트", line: "게임에서 쓸 수 있는 작은 기능들이에요. 한 줄을 추가하고 필요한 것만 쓰세요.", guide: "안내서",
    guideTo: (piece: string) => `안내서: ${piece}`, tile: "업적, 구매 카드", tileClosed: "구매 카드, 일시정지, 소리",
    failed: "설정한 내용을 불러오지 못했어요", first: "게임 스크립트보다 앞에 넣어 주세요.", setUp: (n: number) => count(n, { other: "#개 설정됨." }),
    achievements: "플레이어가 달성하면 게임이 한 줄을 보내요.", card: "구매 카드", cardLine: "게임 안에서 스토어를 열어요.",
    events: "통계용 이벤트", eventsLine: "레벨이 시작하고 끝날 때 알려 주면, 플레이어가 어디에서 멈추는지 볼 수 있어요.",
    lines: {
      earn: "플레이어가 달성하는 곳에 넣어 주세요.", buy: "게임의 구매 버튼에 넣어 주세요. 결제하기 전에 Ruken이 플레이어에게 물어봐요.",
      owns: "플레이어가 가지고 있으면 true예요. Ruken이 답할 때까지는 false이니, 알아야 할 때마다 물어보세요.", event: "그 일이 일어나는 곳에 넣어 주세요.", stat: "점수나 시간을 정수로 보내 주세요.",
      onpause: "paused가 true인 동안 게임을 멈춰 주세요.", onmute: "muted가 true인 동안 소리를 꺼 주세요. 게임에 이 줄이 있으면 Ruken에 소리 버튼이 나와요.",
    },
    example: (code: string) => `${code}: 예시예요. 그 자리에 내 코드를 넣어 주세요.`,
    awardCodes: "업적별 코드 찾기", extraCodes: "추가 콘텐츠별 코드 찾기", pauses: "일시정지와 소리",
    pause: "Ruken이 일시정지할 때 게임이 멈추지 않으면, 메뉴 뒤에서 계속 진행돼요.",
    add: "추가하기", stat: "최고 점수 또는 시간", event: "일어나는 일", name: "무엇인가요?",
    lower: "낮을수록 좋아요", higher: "높을수록 좋아요", stop: "중지하기", stopped: "중지됨",
    full: "게임 하나에 기록과 이벤트를 중지한 것까지 합쳐 20개까지 넣을 수 있어요.", closed: "아직 기록과 이벤트를 추가할 수 없어요.",
    yours: "내 기록과 이벤트", better: "어느 쪽이 더 좋은가요?", toOne: (does: string, name: string) => `${does}: ${name}`, stopAsk: (name: string) => `${name}: 중지할까요?`,
    stopLine: "더 이상 기록하지 않아요. 지금까지의 숫자는 통계에 남고, 다시 시작할 수 있어요.", keep: "계속하기", again: "다시 시작하기",
  },
  numbers: {
    most: "가장 많이 달성", rarest: "가장 드묾", stats: "최고 점수와 시간", events: "게임에서 일어나는 일",
    people: (shown: string) => `${shown}명`, times: (shown: string) => `${shown}번`, middle: (value: string) => `중간값: ${value}`,
    none: "아직 없어요", earned: "번 돈", fees: "추가 콘텐츠 수익, 수수료 제외",
  },
  // The check by a person at Ruken, and one game's store turned off.
  check: {
    extra: "추가 콘텐츠", achievement: "업적", language: "언어", edition: "버전", locked: "잠김", unlocked: "열림", now: "지금 스토어에 있음", waiting: "대기 중",
    play: "추가 콘텐츠를 잠근 채로 플레이한 다음, 열고 플레이해 보세요.", earn: "게임에서 달성해 보세요. 게임이 코드를 보내면 알림이 나와요.",
    editionPlay: "이 버전을 처음부터 플레이해 보세요. 답변에 빠진 것이 있는지 살펴보세요.",
    editionRows: { says: "플레이어가 읽는 글", age: "이용 연령", files: "파일", content: "제작자가 답한 포함 내용", scan: "스캔에서 찾은 것" },
    editionPlays: { live: "파일은 지금 플레이어가 쓰는 것과 같아요. 글이나 답변만 바뀌었어요.", waiting: "아직 플레이어에게 없는 파일이에요." },
    editionBytes: (size: string) => `모두 ${size}`, newFiles: "파일",
    letInVersion: { new: (name: string) => `${name}: 통과시킬까요? 플레이어가 바로 고를 수 있어요.`, change: (name: string) => `${name}: 바뀐 내용을 통과시킬까요? 플레이어에게 바로 적용돼요.` },
    plays: { live: "지금 플레이어가 쓰는 버전이에요.", waiting: "검토를 기다리는 버전이에요. 게임은 아직 나오지 않았어요." },
    // True of one that players can't see yet, too: its game may not be out, or its maker took it out of the store.
    letIn: { new: (name: string) => `${name}: 통과시킬까요? 승인하면 바로 적용돼요.`, change: (name: string) => `${name}: 바뀐 내용을 통과시킬까요? 승인하면 바로 적용돼요.` },
    noKit: "이 게임은 Ruken 키트를 쓰지 않아요.", why: "왜 돌려보내나요?", note: "제작자에게 더 알려 주세요", accepted: "통과시켰어요.",
    returned: "돌려보냈어요. 제작자에게 알렸어요.", reason: "이유를 골라 주세요.", old: "제작자가 내용을 바꿨어요. 새 내용을 봐 주세요.",
    noGame: "플레이할 수 있는 버전이 없어서 아직 통과시킬 수 없어요. 돌려보내거나 게임 파일을 기다려 주세요.",
    closed: "Ruken은 아직 업적을 받지 않아요. 그대로 두거나 돌려보낼 수 있어요.",
    over: "이미 끝난 시즌이에요. 제작자가 새 마지막 날을 고를 수 있게 돌려보내 주세요.",
  },
  off: {
    title: "스토어", go: "스토어 끄기", ask: (game: string) => `${game} 스토어를 끌까요?`,
    line: (game: string, maker: string) => `다시 켤 때까지 아무도 ${game}의 추가 콘텐츠를 새로 살 수 없어요. 이미 시작한 결제는 끝까지 진행될 수 있어요. ` +
      `플레이어가 산 것은 그대로 남고, 게임도 계속 올라와 있어요. ` +
      `${maker} 님에게는 이렇게 보여요: “신고를 살펴보는 동안 스토어가 꺼져 있어요.”`,
    why: "이유가 뭔가요?", by: (who: string, when: string) => `스토어 꺼짐 · ${who} · ${when}. 플레이어가 산 것은 그대로 남아요.`, on: "스토어 켜기",
  },
} satisfies SellingWords;
