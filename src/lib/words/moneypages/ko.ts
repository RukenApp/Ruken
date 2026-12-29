import { words as money, connection, didntSend, isItYours, nobodyPays, taxFirst, teamMember } from "../money/ko.ts";
import type { MoneyPageWords } from "./shape.ts";

const starts = "새 몫은 모두가 동의한 다음 달부터 시작돼요.";
const feesFirst = "세금과 결제 수수료를 먼저 빼요.";
const everyStudio = "게임이 나와 있고 자기 페이지가 올라와 있는 스튜디오에는 모두 이 페이지가 있어요. 몫만 보여 주고 금액은 절대 보여 주지 않아요.";
const notMe = "내가 바꾸지 않았나요? 지금 비밀번호를 바꾼 다음, 돈을 받을 곳을 확인해 주세요.";

export const words = {
  ...money,
  shares: {
    ...money.shares,
    edit: {
      title: "몫 바꾸기", line: (studio: string) => `${studio} 수익을 누가 얼마나 받는지 정해요. ${starts}`,
      now: (percent: string) => `지금 ${percent}`, share: (name: string) => `${name} 님의 몫 (%)`,
      add: "사람 추가", address: "상대의 Ruken 주소", addGo: "추가하기", remove: (name: string) => `${name} 님 빼기`,
      right: "합계 100%", over: (total: number, off: number) => `합계가 ${total}%예요. ${off}%를 줄여 주세요.`, under: (total: number, more: number) => `합계가 ${total}%예요. ${more}%를 더해 주세요.`,
      instead: "이미 물어봤어요. 다시 물어보면 새 요청이 이전 요청을 대신하고, 다른 사람들은 모두 다시 답해야 해요.",
      go: "모두에게 묻기", sending: "물어보는 중", failed: didntSend,
    },
    waiting: {
      title: "모두의 답을 기다리는 중", yes: "동의", none: "대기 중", no: "거절",
      refused: (name: string) => `${name} 님이 거절해서 이전 몫이 그대로 유지돼요. ${name} 님과 이야기한 다음 다시 물어보세요.`, back: "요청 취소", again: "다시 묻기",
      wait: (names: string, day: string) => `${names} 님이 거절해서 이전 몫이 그대로 유지돼요. ${day}에 다시 물어볼 수 있어요.`,
      againLine: "다시 물어보면 다른 사람들은 모두 다시 답해야 해요.",
    },
    wrong: {
      whole: "1부터 100까지의 정수를 써 주세요.", nobody: "그 사람은 추가할 수 없어요. 주소를 확인해 주세요.", oneOf: "그중 한 명을 추가할 수 없어요. 주소를 확인해 주세요.", sum: "몫의 합계가 100%여야 해요.", twice: "이미 목록에 있는 사람이에요.",
      full: (most: number) => `스튜디오 수익은 ${most}명까지 나눌 수 있어요.`, same: "지금 몫과 같아요. 먼저 하나를 바꿔 주세요.",
      open: "지난번 요청에 바뀐 것이 있어요. 먼저 확인해 주세요.", many: "한 시간 동안 몫을 너무 여러 번 바꿨어요. 조금 기다렸다가 다시 시도해 주세요.",
      wait: (names: string, day: string) => `${names} 님이 거절했어요. ${day}에 다시 물어볼 수 있어요.`,
      today: (names: string) => `오늘 이미 ${names} 님에게 물어봤어요. 내일 다시 물어볼 수 있어요.`,
      fresh: (most: number) => `새로운 사람에게는 하루에 ${most}명까지 물어볼 수 있어요. 누군가를 빼거나 내일 물어봐 주세요.`,
      leaving: "몫이 있는 누군가가 계정을 삭제하는 중이라 아직 몫을 바꿀 수 없어요. 2주 뒤에 다시 시도해 주세요.",
      pool: "지금 모두에게 크리에이터 기금에 대해 묻고 있어요. 답을 기다리거나 먼저 그 요청을 취소해 주세요.",
      over: "끝난 요청이라 답을 바꿀 수 없어요.", changed: "방금 누군가 답을 바꿨어요. 다시 묻기 전에 한 번 더 확인해 주세요.",
    },
  },
  // One ask, as each person in it reads it. Some have never made a game.
  answer: {
    title: (name: string) => `${name} 님이 몫을 바꾸고 싶어 해요`, line: (studio: string) => `${studio} 수익을 누가 나눠 받는지가 바뀌어요. ${starts} 그때까지는 아무것도 바뀌지 않아요.`,
    what: (studio: string) => `${studio} 스튜디오는 Ruken에서 게임을 만들어요. 몫은 그 게임들이 번 돈 중 내가 받는 부분이에요.`,
    list: "지금과 이후의 몫", listPast: "이전과 이후의 몫",
    from: (before: string, after: string) => `${before} → ${after}`, same: (percent: string) => `${percent}, 그대로`,
    fromSaid: (before: string, after: string) => `지금 ${before}, 이후 ${after}`, fromSaidPast: (before: string, after: string) => `이전 ${before}, 이후 ${after}`,
    today: nobodyPays, lose: "더 이상 내 몫이 없게 돼요.",
    ...money.answer,
    yes: "네, 좋아요", no: "아니요, 그대로 둘게요", sending: "보내는 중", failed: didntSend,
    saidYes: (names: string) => `동의했어요. ${names} 님의 답을 기다리고 있어요.`, saidNo: (name: string) => `거절했어요. 이전 몫이 그대로 유지되고, ${name} 님이 내 답을 볼 수 있어요.`,
    change: "내 답 바꾸기", agreed: (day: string) => `모두가 동의했어요. 이 몫은 ${day}에 시작해요.`,
    replaced: "더 새로운 몫으로 바뀌었어요.",
    gone: "끝난 요청이에요. 바뀐 것은 없어요.",
  },
  add: {
    title: "어디로 지급할까요?", done: "돈을 받을 곳", bank: "은행 계좌", wallet: "USDC 지갑",
    bankLine: "지급은 Coinflow가 하고, 은행 정보도 Coinflow가 보관해요. Ruken은 계좌번호 마지막 4자리와 은행이 있는 나라만 보관해요.", form: "은행 계좌용 Coinflow 양식",
    formLine: "은행 정보는 Coinflow 양식에 입력해요. 본인 확인도 거기서 해요.", open: "Coinflow 양식 열기", opening: "여는 중", close: "양식 닫기", noPad: "이 양식에서는 게임패드를 쓸 수 없어요. 터치, 마우스, 키보드를 써 주세요.", down: "Coinflow 양식을 불러오지 못했어요. " + connection,
    checking: "Coinflow가 확인하고 있어요", unfinished: "Coinflow 양식을 끝까지 작성하지 않아서 은행 계좌가 저장되지 않았어요. 준비되면 다시 열어 주세요.",
    notSaved: "Coinflow에 연결하지 못해서 은행 계좌가 아직 저장되지 않았어요. 다시 시도해 주세요.",
    refused: "지난번에 거절된 은행 계좌예요. 다른 계좌를 추가하거나 다시 시도해 보세요.", tryAgain: "이 계좌로 다시 시도",
    walletRefused: "지난번에 이 지갑으로 돈이 도착하지 않았어요. 다른 지갑을 추가하거나 다시 시도해 보세요.", tryWallet: "이 지갑으로 다시 시도",
    older: (end: string) => `전에 쓰던 끝자리 ${end} 은행 계좌예요. 다시 여기로 지급할까요?`, useIt: "이 계좌 쓰기",
    ...money.add,
    walletLine: "지급할 수 있도록 이 주소를 보관해요. 지급을 맡은 Ruken 직원은 주소의 끝부분만 볼 수 있어요.",
    usdc: "USDC는 디지털 화폐예요. 1 USDC가 1 미국 달러의 가치를 갖도록 만들어졌어요.",
    twice: "두 번 확인해 주세요. 잘못된 주소로 보낸 돈은 돌아올 수 없어요.", network: (network: string) => `${network} 네트워크의 USDC 지갑이어야 해요.`,
    address: "내 USDC 지갑 주소", walletWrong: "지갑 주소가 맞지 않는 것 같아요. 확인하고 다시 시도해 주세요.",
    yours: isItYours, yes: "네, 내 지갑이에요", no: "아니요, 바꿀게요",
    saved: "저장했어요", bankFrom: (day: string, end: string) => `${day}부터 끝자리 ${end} 은행 계좌로 지급해요.`, walletFrom: (day: string, end: string) => `${day}부터 끝자리 ${end} 지갑으로 지급해요.`,
    bankTax: (end: string) => `세금 양식을 내면 내 몫이 끝자리 ${end} 은행 계좌로 가요.`, walletTax: (end: string) => `세금 양식을 내면 내 몫이 끝자리 ${end} 지갑으로 가요.`,
    told: "스튜디오 알림함으로도 알려 드렸어요.", finish: "완료", later: "나중에",
  },
  sure: {
    title: "본인 확인", line: "돈을 받을 곳이 바뀌는 일이라 먼저 확인할게요.", formLine: "누가 돈을 받는지 정하는 양식이라 먼저 확인할게요.", yoursLine: "맞다고 하면 이 지갑으로 지급하게 되니 먼저 확인할게요.", password: "비밀번호", code: (end: string) => `끝자리가 ${end}인 휴대폰으로 보낸 6자리 인증번호`,
    emailCode: "이메일로 보낸 6자리 인증번호", sent: "인증번호를 보냈어요.", sentAgain: "새 인증번호를 보냈어요. 가장 최근 번호를 써 주세요.", unsent: "지금은 문자로 인증번호를 보낼 수 없어요. 비밀번호를 써 주세요.",
    empty: "먼저 비밀번호를 입력해 주세요.", emptyCode: "먼저 인증번호 6자리를 모두 입력해 주세요.", checking: "확인하는 중", failed: "안 됐어요. " + connection,
    wrongPassword: "비밀번호가 맞지 않아요. 다시 시도해 주세요.", wrongCode: "인증번호가 맞지 않아요. 다시 시도해 주세요.", text: "대신 문자로 인증번호 받기", texting: "문자 보내는 중", usePassword: "대신 비밀번호 쓰기",
    noText: "문자를 보내지 못했어요. 다시 시도하거나 비밀번호를 써 주세요.", many: "너무 많이 시도했어요. 조금 기다렸다가 다시 시도해 주세요.", old: "시간이 좀 지나서 다시 확인해야 해요.", go: "계속하기",
  },
  tax: {
    title: "세금 양식", line: "법에 따라 지급하기 전에 이 양식이 필요해요.", short: taxFirst, where: "어디에서 세금을 내나요?", us: "미국", other: "다른 나라",
    open: "양식 열기", form: "세금 양식", safe: "Ruken은 납세자 번호를 절대 볼 수 없어요.", said: "세금을 낸다고 답한 곳",
    notDone: "양식이 완료됐다는 소식을 아직 받지 못했어요. 보냈다면 조금 뒤에 다시 와 주세요. 보내지 않았다면 다시 열어 주세요.", down: "양식을 불러오지 못했어요. " + connection,
    ...money.tax, doneLine: "달라진 것이 있으면 여기에서 바꿔 주세요.", change: "바꾸기", keep: "그대로 두기",
    kept: "새 양식을 보내지 않았다면 이전 양식이 그대로 유지돼요.",
    goesOn: "바꾼 양식을 확인하는 동안에도 지급은 멈추지 않아요.",
  },
  join: {
    from: (maker: string) => `${maker} 님의 링크로 가입하고 있어요.`,
    line: (maker: string) => `멤버십 요금을 내면, 제작자 기금에 보태는 돈의 절반이 12개월 동안 ${maker} 님에게 가요. 추가로 드는 돈은 없어요.`,
  },
  // Open to anyone. It never holds an amount.
  split: {
    title: (studio: string) => `${studio} 수익을 나누는 방법`, address: (handle: string) => `ruken.io/@${handle}/money`,
    line: (address: string) => `누구나 ${address} 에서 이 페이지를 볼 수 있어요. ${everyStudio}`,
    pool: (part: string) => `먼저 ${part}가 크리에이터 기금으로 가요. 팬 클립과 방송으로 플레이어를 데려온 크리에이터를 위한 돈이에요. 나머지는 이렇게 나눠요:`,
    lineFriends: (studio: string, address: string) => `지금은 ${studio}의 친구만 ${address} 에서 이 페이지를 볼 수 있어요. ${everyStudio}`,
    today: `${nobodyPays} 정식 출시부터 이렇게 돼요.`,
    extra: "추가 콘텐츠를 사면", fees: feesFirst, ruken: "Ruken",
    play: "회원이 플레이하면", playLine: "세금과 결제 수수료를 뺀 모든 멤버십 요금의 절반이 제작자 기금에 들어가요. 회원 한 명의 몫은 그 회원이 플레이한 게임들에, 게임마다 플레이한 시간에 따라 가요.",
    fan: "Ruken에 새로운 사람을 데려온 스튜디오는 그 회원이 기금에 보탠 돈의 절반을 12개월 동안 받아요.",
    inside: (studio: string) => `${studio} 안에서`, member: teamMember,
  },
  inbox: {
    pool: (name: string) => `${name} 님이 크리에이터 기금을 바꾸고 싶어 해요`,
    earned: (month: string) => `${month} 크리에이터 수익`,
    final: (month: string) => `${month} 정산서가 확정됐어요`, made: (studio: string, amount: string) => `${studio} · ${amount}`,
    paid: (amount: string) => `${amount}를 보냈어요`, paidBank: (end: string) => `끝자리 ${end} 은행 계좌로 보냈어요. 은행에 표시될 때까지 시간이 걸릴 수 있어요.`, paidWallet: (end: string) => `끝자리 ${end} USDC 지갑으로 보냈어요`,
    bankNo: "은행이 거절했어요", walletNo: "돈이 지갑에 도착하지 않았어요", noLine: (amount: string) => `${amount}는 안전하게 보관하고 있어요. 고치면 지급받을 수 있는 다음 지급일에 보내 드려요.`, noNext: "다음 지급을 받을 수 있게 고쳐 주세요.", fix: "고치기",
    changed: "돈을 받을 곳이 바뀌었어요", changedBank: (end: string) => `이제 끝자리 ${end} 은행 계좌예요. ${notMe}`, changedWallet: (end: string) => `이제 끝자리 ${end} 지갑이에요. ${notMe}`,
    confirm: isItYours, confirmLine: "맞다고 할 때까지 거기로는 아무것도 보내지 않아요.", tax: "세금 양식을 고쳐야 해요", taxLine: "제대로 고칠 때까지 지급할 수 없어요.",
    held: (amount: string) => `살펴보는 동안 ${amount}가 기다려요`, heldPaid: (amount: string) => `살펴봤어요. ${amount}가 받을 돈으로 돌아왔어요`, heldFake: (amount: string) => `살펴봤어요. ${amount}가 제작자 기금으로 돌아갔어요`,
    shares: (name: string) => `${name} 님이 몫을 바꾸고 싶어 해요`, sharesLine: "모두가 동의해야 해요", look: "확인하기",
    agreed: "모두가 새 몫에 동의했어요", agreedLine: (studio: string, day: string) => `${studio} · ${day}부터`,
    answer: "Ruken이 수익 질문에 답했어요", about: (month: string, line: string) => `${month} 정산서 · ${line}`,
  },
  computer: {
    reads: "내가 버는 돈도 볼 수 있어요.",
    again: "이 컴퓨터에서는 아직 수익을 볼 수 없어요. 볼 수 있게 하려면 npx @ruken/cli sign-in 을 입력하고 ‘네’를 눌러 주세요.",
  },
  /** `money` and `cant` promise no pay: for an account on hold, held money, a debt, and a check that failed. */
  leaving: {
    owed: (amount: string) => `받을 돈이 ${amount} 있어요. 먼저 지급한 다음 계정을 삭제해요.`, earned: "번 돈 중에 아직 지급하지 않은 돈이 있어요. 먼저 지급한 다음 계정을 삭제해요.",
    after: (day: string) => `${day} 전까지 마음을 바꿀 수 있어요. 그 뒤에는 저장 데이터, 리뷰, 구매한 모든 것이 영원히 사라져요.`, noWay: "먼저 돈을 받을 방법을 추가해 주세요. 그러지 않으면 지급할 수 없어요.", add: "돈을 받을 방법 추가",
    ifNo: "그 뒤에 은행이 거절하면 지급할 수 없어요.", ifWalletNo: "지갑 주소가 틀리면 지급할 수 없어요.",
    taxFirst: "먼저 세금 양식을 작성해 주세요. 그러지 않으면 지급할 수 없어요.", tax: "세금 양식 열기",
    yoursFirst: "먼저 내 지갑이 맞다고 확인해 주세요. 그러지 않으면 지급할 수 없어요.", yours: "내 지갑 확인하기",
    checkFirst: "먼저 Coinflow가 본인 확인을 해야 해요. 그러지 않으면 지급할 수 없어요.", check: "Coinflow 양식 열기",
    keepFirst: "그렇게 하려면 계정을 유지해 주세요.",
    checking: "Coinflow가 본인 확인을 하고 있어요. 통과하면 먼저 지급한 다음 계정을 삭제해요.",
    // The account goes then, paid or not.
    wait: (days: number) => `지급하는 데 최대 ${days}일이 더 걸릴 수 있어요. 그 뒤에는 지급하지 못했더라도 계정이 사라져요.`,
    late: (days: number) => `계정을 삭제하는 데 최대 ${days}일이 더 걸릴 수 있어요.`,
    money: "아직 지급하지 않은 돈이 있어요.",
    cant: "지금은 지급할 수 없어요. 계정을 삭제하면 이 돈을 받지 못할 수도 있어요.",
    young: "18세가 되기 전에는 지급할 수 없어요. 계정을 삭제하면 나중에도 지급할 수 없어요.",
    sharers: "스튜디오 수익을 나누는 사람들도 그때부터 이 수익을 받지 못해요.",
  },
  // The page that stands in for Coinflow's form where the money is pretend. Real makers never see it.
  testForm: {
    title: "테스트 양식", line: "가짜 돈을 쓰는 동안 Coinflow를 대신하는 양식이에요. 진짜 은행 정보를 입력하지 마세요.",
    end: "지어낸 은행 계좌의 마지막 4자리", story: "지급 결과", stories: { fine: "도착해요", refused: "은행이 거절해요", "back-late": "나중에 되돌아와요" },
    check: "본인 확인", checks: { passed: "통과", waiting: "아직 확인 중", failed: "통과하지 못함" },
    save: "은행 계좌 저장", only: "본인 확인만 보내기", leave: "양식에서 나가기", wrong: "숫자 4자리를 입력해 주세요.",
    taxLine: "가짜 돈을 쓰는 동안 세금 양식을 대신하는 양식이에요. 진짜 납세자 번호를 입력하지 마세요.", tax: "양식 결과", taxes: { done: "완료됐어요", fix: "고쳐야 해요" }, send: "양식 보내기",
  },
} satisfies MoneyPageWords;
