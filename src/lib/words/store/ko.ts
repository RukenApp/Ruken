import { countsIn } from "../counts.ts";
import type { StoreWords } from "./shape.ts";

// Prices, days and percents come in already written for the person's language.
const count = countsIn("ko");
const retry = "다시 시도";
const connection = "Wi-Fi나 데이터를 확인하고 다시 시도해 주세요.";
const failed = "처리되지 않았어요. " + connection;
const unsure = "처리됐는지 확인하지 못했어요. " + connection;
const back = "스토어로 돌아가기";
const keeps = "구매한 것은 모두 그대로 내 것이에요.";

export const words = {
  title: "스토어",
  pass: "시즌 패스",
  extra: "추가 콘텐츠",
  tile: {
    from: (maker: string) => `${maker} 님의 추가 콘텐츠`,
    all: (n: number) => (n === 1 ? "추가 콘텐츠 1개" : count(n, { other: "추가 콘텐츠 #개 모두 보기" })),
    none: "아직 추가 콘텐츠가 없어요",
    noneLine: (maker: string) => `${maker} 님이 아직 추가하지 않았어요.`,
  },
  buy: (price: string) => `구매 · ${price}`,
  buyPass: (name: string, price: string) => `${name} 구매 · ${price}`,
  owned: "보유 중",
  until: (day: string) => `${day}까지`,
  over: "이번 시즌은 끝났어요. 구매한 사람은 모든 레벨을 그대로 가져요.",
  page: {
    more: "추가 콘텐츠 더 보기",
    once: "한 번만 결제해요. 자동으로 갱신되지 않고, 계속 내 것이에요.",
    noRefunds: "추가 콘텐츠는 환불되지 않으니 사기 전에 확인해 주세요.",
    failed: "스토어를 불러오지 못했어요",
    failedLine: connection,
    retry,
  },
  paused: "잠시 구매할 수 없어요.",
  // What the buy card says besides its own words.
  card: {
    opened: (game: string) => `${game} 게임에서 연 창이에요.`,
    noRefund: "환불되지 않아요.",
    back,
    unsure: "처리됐는지 확인하지 못했어요. 다시 확인해서 마쳐 주세요. 두 번 결제되지 않아요.",
    check: "다시 확인",
    checking: "확인하는 중",
    askHelp: "이 결제에 문제가 생겼어요. 도움말에 문의해 주세요.",
    changed: "창을 연 뒤에 이 추가 콘텐츠가 바뀌었어요. 결제하기 전에 확인해 주세요.",
    gone: "이제 스토어에 없어요.",
    older: "결제를 시작한 뒤에 이 추가 콘텐츠가 바뀌었어요. 결제를 시작했을 때의 가격으로 결제돼요.",
    test: "테스트예요. 아무도 돈을 내지 않아요.",
    signIn: (name: string) => `그러면 산 콘텐츠(${name})가 내 계정에 남아요. 로그인하면 바로 구매 화면으로 돌아와요.`,
    // Over a game, joining first.
    join: (game: string) => `구매하려면 Ruken에 가입해야 해요. 가입하면 ${game} 게임이 닫혀요.`,
    stay: "게임에 남기",
    // Until real payments are in, a test card and a test wallet stand where Coinflow's own form will be.
    testCard: "테스트 카드 고르기",
    works: "결제되는 카드",
    turnedDown: "거절되는 카드",
    walletYes: "승인하기",
    walletNo: "거절하기",
  },
  // The paused card in a game.
  playing: {
    extras: "추가 콘텐츠",
    failed: "추가 콘텐츠를 불러오지 못했어요",
    failedLine: connection,
    retry,
    keep: "계속 플레이",
    whole: "스토어 전체 보기",
    back: "추가 콘텐츠로 돌아가기",
  },
  // The small note over a game.
  note: {
    bought: (name: string) => `${name} 구매 완료`,
    achievement: "업적",
    have: (percent: string) => `플레이어의 ${percent}가 달성했어요`,
    few: "달성한 플레이어가 10명 미만이에요",
    fresh: "신규",
    freshLine: "새 게임이라 아직 통계가 없어요",
    test: "테스트일 뿐이에요. 아무것도 남지 않아요.",
  },
  own: {
    count: (n: number) => count(n, { other: "추가 콘텐츠 #개" }),
    none: "아직 없어요",
    bought: (day: string) => `${day} 구매`,
    play: "플레이",
    gone: (game: string) => `${game}, 이제 Ruken에 없어요`,
    everywhere: "로그인한 모든 휴대폰, 태블릿, 컴퓨터에서 쓸 수 있어요.",
    older: "가진 것 중에 아직 나이가 안 돼서 쓸 수 없는 것이 있어요.",
  },
  membership: {
    title: "멤버십",
    member: "회원이에요",
    cancelled: "해지함",
    not: "회원 아님",
    // Beside Membership in Settings, only while it is true.
    now: "지금은 무료",
    free: "정식 출시 전까지 무료",
    freeLine: "정식 출시 후에는 한 달에 $9.99예요. 동의하지 않으면 아무것도 청구되지 않아요.",
    paid: (price: string) => `한 달에 ${price}`,
    next: (day: string) => `다음 결제일 ${day}`,
    until: (day: string) => `${day}까지 회원이에요`,
    untilLine: "더 이상 청구되지 않아요. " + keeps,
    none: "가입하고 Ruken 게임 하기",
    join: "Ruken 가입하기",
    again: "다시 가입하기",
    cancel: {
      go: "멤버십 해지",
      ask: "멤버십을 해지할까요?",
      keep: "멤버십 유지하기",
      sending: "해지하는 중",
      failed,
      unsure,
      paid: (day: string) => `${day}까지는 계속 회원이고, 더 이상 청구되지 않아요.`,
      paidLine: keeps + " 언제든 다시 가입할 수 있어요.",
      free: `멤버십이 지금 끝나요. ${keeps} 언제든 다시 가입할 수 있어요.`,
    },
    refund: {
      go: "환불 요청하기",
      ask: (price: string) => `이번 달 요금 ${price}, 환불받을까요?`,
      line: "결제한 방법으로 돌려받고, 멤버십은 지금 끝나요. 추가 콘텐츠와 시즌 패스는 그대로 내 것이고 환불되지 않아요.",
      // Two payments for the same days, and only one goes back.
      lineStays:
        "결제한 방법으로 돌려받아요. 다른 결제가 이 기간에 적용돼서 계속 회원이에요. 추가 콘텐츠와 시즌 패스는 환불되지 않아요.",
      yes: (price: string) => `${price} 환불받기`,
      sending: "보내는 중",
      failed,
      unsure,
      back: "뒤로",
      started: "환불이 진행 중이에요. 아직 끝나지 않았어요.",
      // The provider said no. Trying again starts a new one.
      refused: "돈을 돌려보내지 못해서 아무것도 바뀌지 않았어요. 나중에 다시 시도하거나 도움말에 문의해 주세요.",
      title: "환불",
      done: (price: string) => `${price}를 돌려드리고 있어요`,
      doneLine: "멤버십이 끝났어요. " + keeps,
      stays: "다른 결제가 이 기간에 적용돼서 아직 회원이에요.",
      only: "멤버십만 환불받을 수 있어요. 추가 콘텐츠와 시즌 패스는 환불되지 않아요.",
    },
  },
} satisfies StoreWords;
