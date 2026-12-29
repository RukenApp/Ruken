import { countsIn } from "../counts.ts";
import type { MoneyWords } from "./shape.ts";

// Every amount is in dollars and read out as 달러, so the particles after one are 가, 는 and 를.
const count = countsIn("ko");
const connection = "Wi-Fi나 데이터를 확인하고 다시 시도해 주세요.";
const didntSend = "보내지 못했어요. " + connection;
const didntSave = "저장하지 못했어요. " + connection;
const retry = "다시 시도";
const oldStay = "모두가 동의할 때까지 이전 몫이 그대로 유지돼요.";
const teamMember = "팀원";
const showsHere = "회원이 추가 콘텐츠를 사거나 게임을 플레이하면 여기에 돈이 표시돼요.";
// The same words as How makers are paid, in ../makerpages.
const nobodyPays = "아직 아무도 돈을 내지 않아요. Ruken은 정식 출시 전까지 무료예요.";
const isItYours = "내 지갑이 맞나요?";
const taxFirst = "이 양식이 있어야 돈을 지급할 수 있어요.";
const paydayLate = "지급일이 지났는데 아직 보내지 못했어요. 돈은 안전하고, 보내면 알려 드릴게요.";
const whoSees = "나, 몫이 있는 사람, 그리고 이 정보가 필요한 Ruken 직원만 볼 수 있어요.";
const fans = (n: number) => count(n, { other: "팬 #명" });
const players = (n: number) => count(n, { other: "플레이어 #명" });

export const words = {
  locale: "ko",
  currency: "USD",
  title: "수익", back: "수익으로 돌아가기", studio: "스튜디오로 돌아가기", studioName: "스튜디오", connection, retry, failed: "수익을 불러오지 못했어요", loading: "불러오는 중",
  limited: "너무 여러 번 했어요. 조금 기다렸다가 다시 시도해 주세요.", missing: "여기에 없어요.",
  page: {
    // 부터 with both days: people at Ruken press the buttons, and no day is promised that depends on them.
    line: (least: string) => `정산서는 10일부터 확정돼요. 받을 돈이 ${least}가 되면 15일부터 지급해요. ${whoSees}`,
    young: `정산서는 10일부터 확정돼요. ${whoSees}`,
    off: (least: string) => `${nobodyPays} 정식 출시부터는 정산서가 10일부터 확정되고, 받을 돈이 ${least}가 되면 15일부터 지급해요. ${whoSees}`,
    none: "아직 수익이 없어요", noneLine: showsHere, noneBank: "지금 은행 계좌를 추가해서 미리 준비해 두세요.",
    paused: "지급이 잠시 중단됐어요. 돈은 안전해요.",
    late: (month: string) => `${month} 정산서가 늦어지고 있어요. 돈은 안전하고, 확정되면 알려 드릴게요.`,
    overdue: paydayLate,
    missing: (n: number) => n === 1 ? "정산서 하나가 여기에 없어요. 문제가 생겨서 살펴보고 있어요." : count(n, { other: "정산서 #개가 여기에 없어요. 문제가 생겨서 살펴보고 있어요." }),
    moved: (day: string) => `15일에는 은행이 쉬어서 ${day}부터 지급해요.`,
    coming: (day: string) => `${day}부터 지급 예정`, paid: (day: string) => `${day}에 지급됨`, waiting: "대기 중", sent: "보내는 중",
    soFar: (month: string) => `${month} 현재까지`, final: (day: string) => `${day}부터 확정`, poolLater: "제작자 기금은 10일부터 더해져요.",
    poolLate: "제작자 기금은 그 달의 정산서가 확정되면 더해져요.",
    year: (studio: string) => `${studio} 올해 수익`, upTo: (month: string) => `${month}까지`,
    open: (studio: string) => `${studio} 수익을 어떻게 나누는지는 누구나 볼 수 있지만, 금액은 절대 볼 수 없어요.`, openGo: "그 페이지 보기",
    openFriends: (studio: string) => `지금은 ${studio}의 친구만 수익을 어떻게 나누는지 볼 수 있고, 금액은 절대 볼 수 없어요.`,
  },
  pay: {
    off: { title: "아직 수익이 없어요", line: "정식 출시부터 회원이 추가 콘텐츠를 사거나 게임을 플레이하면 돈을 벌어요." },
    suspended: { title: "지급이 보류되어 있어요", line: "계정이 정지된 동안에는 지급하지 않아요. 돈은 안전해요." },
    "in-flight": { title: "지난번 지급을 Coinflow에 확인하고 있어요.", line: "잘 처리됐는지 아직 몰라요. 알게 될 때까지 나머지 돈은 기다려요." },
    owes: { title: "아직 지급할 돈이 없어요", line: (amount: string) => `다음에 버는 돈에서 ${amount}를 빼요. 우리에게 보낼 돈은 없어요.` },
    nothing: { title: "아직 수익이 없어요", line: showsHere },
    "under-18": { title: "돈은 안전해요.", line: "아직 18세 미만에게는 지급할 수 없어요." },
    "no-way": { title: "아직 은행 계좌를 추가하지 않았어요", line: "추가할 때까지 내 몫은 기다려요. 은행 계좌나 USDC 지갑 모두 돼요.", go: "은행 계좌 추가" },
    "bank-no": {
      bank: (day: string) => `은행이 ${day} 지급을 거절했어요.`,
      bankLine: (amount: string) => `${amount}는 안전하게 보관하고 있어요. 은행 계좌를 확인해 주세요. 고치면 지급받을 수 있는 다음 지급일에 보내 드려요.`,
      wallet: (day: string) => `${day} 지급이 지갑에 도착하지 않았어요.`,
      walletLine: (amount: string) => `${amount}는 안전하게 보관하고 있어요. 지갑 주소를 확인해 주세요. 고치면 지급받을 수 있는 다음 지급일에 보내 드려요.`,
      go: "고치기",
    },
    confirm: {
      title: isItYours, line: "돈을 받을 곳이 바뀌어서 먼저 확인할게요. 맞다고 할 때까지 돈은 기다려요.", go: "확인하기",
      firstLine: "지갑을 추가해서 먼저 확인할게요. 맞다고 할 때까지 돈은 기다려요.",
    },
    checking: { title: "Coinflow가 확인하고 있어요", line: "첫 지급 전에 Coinflow가 본인인지 확인해요. 돈은 안전하게 기다리고 있어요." },
    "check-no": {
      title: "Coinflow가 본인 확인을 하지 못했어요", line: "Coinflow 양식을 열고 다시 시도해 주세요. 돈은 안전하게 기다리고 있어요.", go: retry,
      first: "하나 더 남았어요: Coinflow 본인 확인", firstLine: "첫 지급 전에 꼭 해야 해요. 돈은 안전하게 기다리고 있어요.", firstGo: "양식 열기",
      unasked: { title: "아직 Coinflow에 연결하지 못했어요", line: "그래서 확인 결과를 아직 몰라요. 돈은 안전하게 기다리고 있어요.", go: retry },
    },
    tax: {
      title: "하나 더 남았어요: 세금 양식", line: taxFirst, go: "작성하기",
      fix: "세금 양식을 고쳐야 해요", fixLine: "맞지 않는 내용이 있어요. 고칠 때까지 돈은 기다려요.", fixGo: "고치기",
    },
    "next-time": {
      title: (next: string) => `${next}부터 지급돼요`, small: (next: string) => `다음 지급일은 ${next}이에요`,
      unsure: "돈이 기다리고 있어요",
      line: (day: string) => `은행 계좌나 지갑이 늦게 등록되어 ${day} 지급에는 들어가지 못했어요. 돈은 안전해요.`,
    },
    small: { title: (least: string) => `받을 돈이 ${least}가 되면 지급돼요`, line: (amount: string) => `지금까지 받을 돈은 ${amount}예요. 그때까지 여기에서 기다려요.` },
    "pay-no": { title: "Coinflow가 지급을 두 번 거절했어요", line: "돈은 안전하게 보관하고 있어요. Ruken 직원이 Coinflow에 이유를 물어보고, 다음 지급일에 다시 시도해요." },
    ready: { title: (day: string) => `${day}부터 지급 예정`, line: "따로 할 일은 없어요." },
  },
  others: { noWay: (name: string) => `${name} 님이 은행 계좌나 지갑을 추가할 때까지 대기`, waits: (name: string) => `${name} 님의 몫 대기 중` },
  held: {
    title: (amount: string) => `살펴보는 동안 ${amount}가 기다려요`, why: (reason: string) => `이유: ${reason}`,
    reasons: { plays: "이번 달 플레이를 확인하고 있어요.", studio: "이 스튜디오에 대해 확인하고 있는 것이 있어요.", check: "일부 지급은 직접 확인해요. 이번이 그중 하나예요." },
    line: "문제가 없으면 받을 돈으로 돌아가요. 가짜 플레이였다면 제작자 기금으로 돌아가요.",
    creator: "크리에이터 수익이에요. 진짜 플레이였다면 받을 돈으로 돌아가요.",
    creatorFake: (amount: string) => `살펴봤더니 진짜 플레이가 아니었어요. 그 플레이로는 ${amount}를 벌 수 없어요.`,
    paid: (amount: string) => `살펴봤는데 문제가 없었어요. ${amount}가 받을 돈으로 돌아왔어요.`,
    fake: (amount: string) => `살펴봤더니 진짜 플레이가 아니었어요. ${amount}가 제작자 기금으로 돌아갔어요.`,
  },
  earned: {
    title: "번 돈", back: "번 돈으로 돌아가기", home: "크리에이터 스튜디오로 돌아가기", homeName: "크리에이터 스튜디오", total: "번 돈 합계",
    line: "크리에이터 기금을 켠 제작자는 내 팬 클립과 방송이 플레이어를 데려오면 돈을 줘요.",
    year: "올해 지급됨", payments: (n: number) => count(n, { other: "지급 #건" }), all: "Ruken에서 한 모든 활동",
    atLeast: (n: number) => count(n, { other: "플레이어 #명 이상" }),
    from: (month: string) => `${month} 수익이 온 곳`,
    clips: "팬 클립", streams: "방송", brought: (shown: string) => `${shown} 데려옴`,
    "players-back": (shown: string) => `${shown} 환불받음`,
    "players-again": (shown: string) => `${shown}의 결제가 다시 들어옴`,
    waits: (amount: string) => `새 플레이어가 아직 환불받을 수 있어서 ${amount}가 기다리고 있어요.`,
    held: "보류된 돈", studio: "스튜디오",
  },
  statements: {
    title: "정산서", none: "아직 정산서가 없어요", older: "이전 달 더 보기", open: "열기", openOne: (month: string) => `${month} 열기`, openOf: (month: string, studio: string) => `${studio} ${month} 열기`,
    final: (month: string) => `${month} · 확정`, paid: (month: string, day: string) => `${month} · ${day} 지급됨`, waits: (month: string) => `${month} · 내 몫 대기 중`, part: (month: string) => `${month} · 내 몫 일부 대기 중`,
    fake: (month: string) => `${month} · 제작자 기금으로 돌아간 돈 있음`,
  },
  statement: {
    tab: (month: string, studio: string) => `${month} · ${studio}`,
    final: (day: string) => `${day}에 확정됐어요.`, coming: (day: string) => `${day}부터 지급 예정이에요.`, paid: (day: string) => `${day}에 지급됐어요.`, overdue: paydayLate,
    made: (studio: string) => `${studio} 수익 내역`, total: (studio: string) => `${studio} 수익`, shared: "나눈 내역",
    lines: {
      sales: (n: number) => count(n, { other: "판매한 추가 콘텐츠 · #건" }), fees: "세금과 결제 수수료", ruken: (percent: string) => `Ruken 몫 ${percent}`,
      pool: (hours: number) => count(hours, { other: "제작자 기금 · 회원이 플레이한 #시간" }), fans: (n: number) => `팬 데려오기 · ${fans(n)}`,
      "fan-back": "팬 한 명이 환불받음", dispute: "카드 회사가 다시 가져감", "dispute-back": "카드 회사가 돌려줌",
      fix: (month: string) => `${month} 정정`,
      creators: (part: string, made: string) => `크리에이터 기금 · 게임이 번 돈(${made})의 최대 ${part}`,
      "creators-back": "크리에이터 기금 조정",
    },
    more: {
      fees: "결제마다 드는 비용과 결제에 포함된 세금이에요.", ruken: "세금과 결제 수수료를 뺀 다음에 계산해요.",
      pool: "회원 한 명의 몫은 그 회원이 플레이한 게임들에, 플레이한 시간에 따라 가요. 아무것도 플레이하지 않은 회원의 돈은 모두의 플레이 시간에 따라 나눠요.",
      fans: "내가 데려온 팬이 제작자 기금에 보탠 돈의 절반이에요.",
      creators: "게임마다 낸 몫은 그 게임에 플레이어를 데려온 크리에이터에게 가요.",
      "creators-back": "이전 달 크리에이터 수익이 바뀐 금액이에요.",
      "fan-back": "그 결제에서 받은 내 몫도 돌아가요.", dispute: "결제한 사람이 은행에 환불을 요청해서 돌려받았어요. 내 몫도 돌아가요.",
      "dispute-back": "은행이 결정을 바꿔서 내 몫이 다시 내 것이 됐어요.",
    },
    person: (name: string, percent: string) => `${name} · ${percent}`, you: (name: string) => `나 (${name})`, left: "떠난 사람", waits: "내 몫 대기 중", part: "내 몫 일부 대기 중",
    toBank: (end: string) => `끝자리 ${end} 은행 계좌로 현금 지급`, toWallet: (end: string) => `끝자리 ${end} 지갑으로 USDC 지급`,
    paidBank: (end: string) => `끝자리 ${end} 은행 계좌로 지급됨`, paidWallet: (end: string) => `끝자리 ${end} 지갑으로 지급됨`,
    below: "이번 달은 마이너스라서 나중에 들어오는 돈에서 빼요. 아무도 돈을 보내지 않아도 돼요.",
    failed: "정산서를 불러오지 못했어요",
    save: "파일로 저장", saving: "저장하는 중", saveFailed: didntSave,
    file: { name: (month: string) => `ruken-money-${month}.csv`, columns: { line: "항목", game: "게임", amount: "미국 달러", why: "이유" } },
  },
  ask: {
    go: "질문하기", title: "이 항목에 대해 질문하기", held: "이 돈에 대해 질문하기", heldMoney: "보류된 돈", label: "내 질문", hint: "질문을 써 주세요", about: (line: string) => `질문하기: ${line}`, yours: (question: string) => `내 질문: ${question}`,
    line: "Ruken 직원이 스튜디오 알림함으로 답해 드려요.", send: "보내기", sending: "보내는 중", failed: didntSend,
    sent: "보냈어요. 직원이 스튜디오 알림함으로 답해 드려요.", asked: "질문함 · 답변 대기 중", answered: (when: string) => `Ruken이 답함 · ${when}`,
    empty: "먼저 질문을 써 주세요.", long: (most: number) => `${most}자까지 쓸 수 있어요.`,
    many: (most: number) => `하루에 질문을 ${most}개까지 할 수 있어요. 이 질문은 내일 해 주세요.`, late: (days: number) => `정산서가 확정된 뒤 ${days}일 동안만 질문할 수 있어요. 그 기간이 끝났어요.`,
    which: (last: number) => `1부터 ${last}까지 중에서 항목을 골라 주세요.`,
  },
  pool: {
    line: "팬 클립과 방송으로 내 게임에 플레이어를 데려온 크리에이터에게 돈을 주세요.",
    part: (percent: string) => `게임이 번 돈의 ${percent}`, change: "크리에이터 기금 바꾸기",
    how: "게임이 번 돈 중 쓸 비율", save: "저장", ask: "모두에게 묻기",
    needs: "먼저 수익을 나누는 모두가 동의해야 해요.",
    sharesAsked: "지금 모두에게 몫 변경을 묻고 있어요. 답을 기다리거나 먼저 그 요청을 취소해 주세요.",
    today: "오늘 물어본 사람 중 아직 답하지 않은 사람이 있어요. 내일 다시 시도해 주세요.",
    leaving: "몫이 있는 누군가가 계정을 삭제하는 중이에요. 2주 뒤에 다시 시도해 주세요.",
    same: "다음 달 계획이 이미 그렇게 되어 있어요.",
    players, few: "플레이어 10명 미만",
    paid: (amount: string, n: number) => count(n, { other: `크리에이터 #명에게 ${amount}` }),
    clips: (shown: string) => `팬 클립에서 ${shown}`, streams: (shown: string) => `방송에서 ${shown}`,
    brought: "데려온 플레이어", payout: "크리에이터에게 지급", most: "플레이어를 가장 많이 데려온 사람",
    who: "크리에이터의 클립이나 방송에서 ‘플레이’를 눌렀을 때 그 게임이 처음이었던 플레이어를 세요. 그 뒤 30일 안에 요금을 내는 회원으로 15분 이상 플레이해야 해요.",
    howShared: "한 달 동안 클립이나 방송 중 한쪽이 아무도 데려오지 못하면 그 몫은 다른 쪽으로 가요. 둘 다 데려오지 못하면 스튜디오에 남아요.",
    limited: (part: string) => `이번 달에는 다른 곳에서 돈이 빠져서, 크리에이터는 한 달 전체 수익의 최대 ${part}까지 받아요.`,
    game: "게임",
    title: "크리에이터 기금", off: "꺼짐", split: "나누는 방법", half: "반반",
    parts: (clips: string, streams: string) => `팬 클립 ${clips} · 방송 ${streams}`,
    wants: (name: string) => `${name} 님이 크리에이터 기금을 바꾸고 싶어 해요`,
    first: "각자 몫을 나누기 전에 먼저 빼요. 모두가 동의할 때까지 아무것도 바뀌지 않아요.",
    from: (day: string) => `${day}부터`, now: "지금", wanted: "요청한 내용",
    starts: (day: string) => `이번 달에 모두가 동의하면 ${day}에 시작해요.`,
    shares: (day: string) => `${day}부터의 몫`,
    before: (day: string, part: string) => `${day}부터 ${part}가 먼저 크리에이터 기금으로 가요.`,
    stops: (day: string) => `${day}부터 꺼져요. 그때까지 번 돈은 크리에이터가 그대로 가져요.`,
    agreed: (day: string) => `${day}부터 시작하는 이 변경에 모두가 동의했어요.`,
    waiting: (names: string) => `물어봄 · ${names} 님의 답을 기다리는 중`,
    no: (name: string) => `거절했어요. 아무것도 바뀌지 않고, ${name} 님이 내 답을 볼 수 있어요.`,
    refused: (names: string) => `${names} 님이 거절해서 아무것도 바뀌지 않아요.`,
    again: (day: string) => `${day}에 다시 물어볼 수 있어요.`,
    ended: "지난번 요청이 끝났어요. 바뀐 것은 없어요. 요청은 7일이 지나거나, 내가 취소하거나, 물어본 사람 중 누군가에게 더 이상 물어볼 수 없게 되면 끝나요.",
  },
  shares: {
    title: "몫이 있는 사람", row: (name: string, now: string) => `${name} · 지금 ${now}`, fresh: (name: string) => `${name} · 새로 추가`, you: "나",
    agreed: "모두가 이 몫에 동의했어요. 바꾸려면 다시 모두가 동의해야 해요.",
    soon: (day: string) => `모두가 동의했어요. 이 몫은 ${day}에 시작해요. 그때까지는 이전 몫이 유지돼요.`,
    both: (day: string) => `모두가 동의한 몫은 ${day}에 시작하고, 이 몫은 모두의 동의를 기다리고 있어요.`,
    alone: "지금은 나뿐이에요.", aloneGo: "수익 나누기", change: "몫 바꾸기", see: "요청 보기",
    asked: (names: string) => `물어봄 · ${names} 님의 답을 기다리는 중`, oldStay,
    wants: (name: string) => `${name} 님이 몫을 바꾸고 싶어 해요`, wantsLine: "모두가 동의해야 해요", look: "확인하기", saidYes: "동의했어요", saidNo: "거절했어요",
    // For whoever asked. It never says which of the two it was, or why someone can't be in it.
    ended: "지난번 요청이 끝났어요. 바뀐 것은 없어요. 요청은 내가 취소하거나, 물어본 사람 중 누군가에게 더 이상 물어볼 수 없게 되면 끝나요.",
    // `who` and `what` go in the two sentences below as they are, and each `what` ends in 몫.
    seen: {
      anyone: "누구나", friends: (studio: string) => `지금은 ${studio}의 친구만`, each: "각자의 몫", named: "내 이름과 내 몫", share: "내 몫",
      now: (who: string, what: string, studio: string) => `${who} ${studio} 수익 페이지에서 ${what}을 볼 수 있어요. 금액은 절대 볼 수 없어요.`,
      later: (who: string, what: string, studio: string) => `게임이 나오고 스튜디오 페이지가 올라가면 ${studio} 수익 페이지가 생겨요. ${who} 거기서 ${what}을 볼 수 있어요. 금액은 절대 볼 수 없어요.`,
      member: `거기에는 이름 대신 “${teamMember}”으로 표시돼요.`,
    },
  },
  ways: {
    title: "돈을 받는 방법", line: "한 가지 방법을 골라 주세요. 매달 10일이 되기 전에 바꾸면 그 달 지급일부터 적용돼요.",
    bank: (end: string) => `끝자리 ${end} 은행 계좌로 현금 받기`, wallet: (end: string) => `끝자리 ${end} 지갑으로 USDC 받기`,
    here: "내 몫이 여기로 가요. Coinflow가 보내 드려요.", said: "은행이 거절했어요", change: "바꾸기",
    cash: "현금", usdc: "USDC", toBank: (end: string) => `끝자리 ${end} 은행 계좌로`, toWallet: (end: string) => `끝자리 ${end} 지갑으로`,
    noBank: "아직 은행 계좌 없음", noWallet: "아직 지갑 없음", noWalletTitle: "아직 USDC 지갑이 없어요", noWalletLine: "먼저 하나 추가해 주세요.",
    addBank: "은행 계좌 추가", addWallet: "지갑 추가", changeBank: "은행 계좌 바꾸기", changeWallet: "지갑 바꾸기",
    set: (day: string, way: string, next: string) => `${day} 지급은 이미 정해졌어요: ${way}. 지금 바꾸면 ${next}부터 적용돼요.`,
    next: "다음 지급", inBank: (amount: string) => `은행 계좌로 ${amount}`, inUsdc: (amount: string) => `USDC로 ${amount}`, nothing: "아직 없어요: 내 몫이 은행 계좌나 지갑을 기다리고 있어요",
    setBank: "은행 계좌로 현금 받기", setWallet: "지갑으로 USDC 받기", walletSaid: "돈이 지갑에 도착하지 않았어요",
    save: "저장", saving: "저장하는 중", failed: didntSave, saved: (day: string) => `저장했어요. ${day}부터 이 방법으로 지급해요.`,
  },
  add: { gone: "로그아웃되어 아무것도 저장되지 않았어요. 로그인하고 다시 시도해 주세요." },
  answer: { stuck: "이 요청에 있는 누군가가 계정을 삭제하는 중이라 요청을 마칠 수 없어요." },
  tax: { done: "세금 양식 완료" },
  fans: {
    title: "팬 데려오기", go: "내 링크",
    line: (studio: string) => `누군가 내 링크로 Ruken에 가입하면, 무엇을 플레이하든 그 사람이 제작자 기금에 보탠 돈의 절반이 12개월 동안 ${studio} 스튜디오로 와요.`,
    row: "링크를 공유해 보세요.", beta: "지금 가입하는 팬은 첫 결제부터 집계돼요.",
    link: "내 링크", share: "링크 공유하기", shareName: "내 링크", message: (studio: string) => `${studio} 링크로 Ruken에 가입하세요`, address: (handle: string) => `ruken.io/join/@${handle}`,
    none: "아직 팬이 없어요", noneLine: "플레이어가 있는 곳에 링크를 올려 보세요. itch.io 페이지, 영상, 게시물 어디든 좋아요.", noGame: "게임이 하나 이상 나오고 내 페이지가 올라가면 링크가 작동해요.",
    brought: "데려온 팬", count: fans, from: "내 링크로 가입함", inMonth: (amount: string, month: string) => `${month}에 ${amount}`, months: "월별",
    ends: "첫 팬의 12개월이 끝나는 날", ended: (n: number) => count(n, { other: "계속 집계 중 · 팬 #명의 12개월이 끝남" }),
    rule: "이 돈은 팬이 아니라 제작자 기금에서 나와요. 이미 회원이었던 사람은 집계되지 않아요.", who: "몇 명이 가입했는지만 보이고, 누구인지는 절대 보이지 않아요.",
  },
  home: { title: "수익", none: "아직 수익이 없어요", soFar: (month: string, amount: string) => `${month} 현재까지: ${amount}`, asked: "몫 변경에 답해 주세요" },
} satisfies MoneyWords;

export { connection, didntSend, isItYours, nobodyPays, taxFirst, teamMember };
