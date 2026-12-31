import { countsIn } from "../counts.ts";
import type { MakerPagesWordsShape } from "./shape.ts";

// Every `person` and `ai` pair is one thing said two ways, and check.ts picks.
const count = countsIn("ko");
const obvious = "시작되지 않거나 광고가 있는 게임처럼 분명히 안 되는 것만 거절해요.";
const restPlayed = "나머지는 모두 사람이 플레이해 봐요";
const asks = "재미있나요? 잘 작동하나요? 게임 페이지에서 본 그 게임인가요?";

const sent = {
  title: "제작자가 게임을 보내요",
  detail: "플레이하는 클립과, 어떤 내용이 있는지에 대한 답을 함께 보내요.",
};
const decided = [
  { title: "공개되거나 돌려보내요", detail: "돌려보낼 때는 제작자에게 이유를 적은 메모를 보내요." },
  { title: "모든 변경 사항도 검토해요", detail: "제작자가 기다리는 동안 플레이어는 이전 버전을 계속 플레이해요." },
] as const;

const extrasToday = "추가 콘텐츠는 아직 열리지 않았어요.";
const paysToday = "아직 아무도 돈을 내지 않아요. Ruken은 정식 출시 전까지 무료예요.";
const feesFirst = "세금과 결제 수수료를 먼저 빼요.";
const ownGames = "Ruken이 직접 만든 게임은 제작자 기금에서 아무것도 가져가지 않아요.";

export const words = {
  looks: {
    person: "통과하는 게임은 모두 사람이 플레이해 봐요. 그러지 않고 공개되는 게임은 없어요.",
    ai: `Ruken AI가 먼저 보고, ${obvious} ${restPlayed}.`,
  },
  /** Stands in for a game's name in the notes makers get. */
  yourGame: "내 게임",
  choose: {
    title: "게임을 고르는 방법 - Ruken",
    description: "게임이 Ruken에 올라가는 과정과, 일부를 돌려보내는 이유를 알려 드려요.",
    headline: "사람이 플레이해 보기 전에는 아무것도 통과하지 못해요.",
    intro: "Ruken은 까다로워요. 모든 게임이 통과하지는 않아요. 그래서 통과한 게임은 특별해요.",
    see: "게임 보기",
    send: "내 게임 보내기",
    path: "게임이 거치는 과정",
    steps: {
      person: [
        sent,
        { title: "사람이 플레이해 봐요", detail: `그러지 않고 통과하는 게임은 없어요. ${asks}` },
        ...decided,
      ],
      ai: [sent, { title: "Ruken AI가 먼저 봐요", detail: obvious }, { title: restPlayed, detail: asks }, ...decided],
    },
    getsIn: "통과하는 게임",
    reasons: [
      "재미있어요. 한 판 더 하고 싶었어요.",
      "잘 시작되고 끝까지 멈추지 않아요.",
      "진짜 게임이고, 게임 페이지에서 본 바로 그 게임이에요.",
      "게임패드로 할 수 있어요.",
      "이름, 글, 사진이 모두 직접 만든 것이에요.",
      "이용 연령이 맞아요.",
      "음란물, 도박, 광고가 없어요.",
    ],
    sentBack: "돌려보내는 게임",
    notes: "제작자가 받는 메모 그대로예요.",
    notYet: "아직 부족할 때",
    example: "처음 1분 동안 아무 일도 일어나지 않으니 첫 점프부터 시작해 주세요.",
    exampleNote: "밑줄 친 부분은 예시예요. 게임을 플레이해 본 사람이 직접 써요.",
    again: "돌아와도 끝이 아니에요",
    fix: "메모에 무엇을 고쳐야 하는지 적혀 있어요. 고친 다음 다시 보내 주세요.",
    tools: "어떻게 만들었는지는 상관없어요",
    anyTools:
      "제작자는 AI를 포함해 원하는 도구를 무엇이든 쓸 수 있어요. 만든 방법이 아니라 게임을 봐요. 그리고 돈을 내고 게임을 피드 위로 올릴 수 없어요.",
    close: "통과한 게임을 만나 보세요.",
  },
  makers: {
    title: "제작자 안내 - Ruken",
    description: "내 게임을 Ruken에 올려 보세요. 모든 게임은 공개하기 전에 사람이 플레이해 봐요.",
    headline: "내 게임을 좋은 게임들과 나란히.",
    intro:
      "Ruken은 까다로워요. 모든 게임을 공개하기 전에 사람이 플레이해 보기 때문에, 내 게임이 좋은 게임들과 나란히 놓여요.",
    send: "내 게임 보내기",
    guide: "제작자 안내서 읽기",
    decides: "통과 여부는 사람이 정해요.",
    note: "고칠 것이 있으면 무엇을 고쳐야 하는지 적은 메모를 받아요.",
    noteTitle: "제작자가 받는 메모",
    choose: "게임을 고르는 방법",
    tools: "AI로 만들었나요? 환영해요. 대충 만들었나요? 여기에는 안 돼요.",
    anyTools: "어떤 도구를 써도 좋아요. 만든 방법이 아니라 게임을 봐요. 브라우저에서 실행되면 보낼 수 있어요.",
    engines: ["Three.js", "PixiJS", "Godot", "Unity", "Unreal", "GameMaker", "Bevy"],
    yours: "게임은 계속 내 것이에요.",
    keep: "독점이 아니에요. itch.io나 다른 곳에도 그대로 두세요. 언제든 Ruken에서 내릴 수 있어요.",
    find: "플레이어가 찾아와요.",
    feed: "새 게임은 눈에 띄도록 위쪽에 나와요. 좋은 게임은 사람들이 플레이해서 올라가요. 돈을 내고 게임을 피드 위로 올릴 수 없어요.",
    computer: "컴퓨터에서 본 Ruken 피드: Floor Fifty 클립이 화면을 채우고, 이름과 플레이 버튼이 보여요",
    phone: "휴대폰에서 본 Ruken 피드: Floor Fifty 세로 클립과 이름, 플레이 버튼이 보여요",
    pictures:
      "컴퓨터와 휴대폰에서 본 피드예요. 내 클립이 화면을 채우고 바로 거기에 플레이 버튼이 있어요. 로그인하지 않아도 누구나 볼 수 있어요.",
    paid: "돈을 받는 두 가지 방법.",
    ways: [
      `추가 콘텐츠가 팔릴 때마다 70%를 가져요. ${extrasToday}`,
      `모든 멤버십 요금의 절반이 제작자에게 가고, 사람들이 플레이한 시간에 따라 나눠요. ${paysToday}`,
    ],
    fees: `${feesFirst} ${ownGames}`,
    /** The owner's own line (2026-12-12), only where makers have links that bring them fans. */
    fan: "팬을 데려오면 처음 12개월 동안, 그 팬이 무엇을 플레이하든 그 팬 요금에서 나오는 제작자 몫의 절반이 내 것이에요.",
    seePaid: "제작자가 돈을 받는 방식 보기",
    how: "게임을 보내는 방법",
    join: { title: "Ruken에 가입하세요", detail: "전화번호나 이메일로 가입해요. 무료예요." },
    add: {
      title: "게임을 추가하세요",
      detail:
        "스튜디오를 열고 게임 파일을 추가해 주세요. 내 컴퓨터의 .zip 파일이나 GitHub 프로젝트를 쓸 수 있어요. 플레이하는 클립도 추가해 주세요.",
    },
    try: {
      title: "해 본 다음 보내세요",
      detail: "먼저 Ruken에서 직접 플레이해 보세요. 그다음 ‘검토 요청하기’를 누르세요.",
    },
    /** The sentence from `looks` comes before this one. */
    wait: { title: "결과를 기다리세요", detail: "다음 발표일은 스튜디오에 나와요." },
    out: { title: "플레이어가 찾아와요", detail: "클립이 피드에 올라가고, 공유할 수 있는 게임 링크가 생겨요." },
    close: "게임을 만들었나요?",
  },
  /** The amounts beside each example are worked out in features/pages/makerpages/money.ts. */
  paid: {
    title: "제작자가 돈을 받는 방식 - Ruken",
    description: "Ruken에서 제작자가 언제 어떻게 돈을 받는지 예를 들어 알려 드려요.",
    headline: "투명하게 공개하는 제작자 수익.",
    intro: `${paysToday} 정식 출시부터는 추가 콘텐츠가 팔릴 때마다 70%를 가지고, 모든 멤버십 요금의 절반이 사람들이 플레이한 시간에 따라 제작자들에게 나뉘어요. ${feesFirst}`,
    extra: {
      title: "누군가 추가 콘텐츠를 사면",
      line: "세금과 결제 수수료를 빼고 남은 돈의 70%를 받아요.",
      today: extrasToday,
      example: "예: 세금과 결제 수수료를 빼고 남은 $10",
      parts: ["나, 제작자", "Ruken"],
    },
    membership: {
      title: "누군가 멤버십 요금을 내면",
      line: "절반은 제작자 기금에 들어가요. 나머지 절반은 Ruken을 운영하는 데 써요.",
      today: "멤버십은 정식 출시 때 시작돼요.",
      example: "예: 세금과 결제 수수료를 뺀 멤버십 요금 $10",
      parts: ["제작자 기금", "Ruken"],
    },
    member: {
      title: "회원 한 명의 몫이 가는 곳",
      line: "그 달에 플레이한 게임들에, 게임마다 플레이한 시간에 따라 가요.",
      example: "예: 10시간 플레이한 회원 한 명이 기금에 보탠 $5",
      games: ["게임 A", "게임 B", "게임 C"],
      played: (game: string, hours: number) => count(hours, { other: `${game}, #시간 플레이` }),
      own: ownGames,
    },
    when: {
      title: "돈을 받는 날",
      line: "정식 출시부터 매달 받아요.",
      days: [
        { day: "한 달이 끝나면", detail: "게임이 번 돈을 합산해요." },
        { day: "10일", detail: "정산서가 확정돼요." },
        { day: "15일", detail: "받을 돈이 $25가 되면 지급돼요." },
      ],
    },
    asked: "궁금한 점",
    questions: [
      { ask: "지금 기금에 돈이 있나요?", answer: `아니요. ${paysToday} 정식 출시부터 이렇게 돼요.` },
      {
        ask: "Ruken이 직접 만든 게임도 몫을 가져가나요?",
        answer: `아니요. ${ownGames} 다른 제작자들이 전부 나눠 가져요.`,
      },
      {
        ask: "플레이어가 추가 콘텐츠를 환불받을 수 있나요?",
        answer: "아니요. 추가 콘텐츠는 환불되지 않으니 설명한 대로 작동해야 해요.",
      },
      { ask: "돈을 내면 더 많이 보여 주나요?", answer: "아니요. 돈을 내고 게임을 피드 위로 올릴 수 없어요." },
    ],
    close: "모두 적어 두었어요.",
    closeLine: "제작자가 돈을 받는 방식은 누구나 읽을 수 있게 적어 두었어요. 비밀 공식은 없어요.",
    agreement: "제작자 계약 읽기",
  },
} satisfies MakerPagesWordsShape;
