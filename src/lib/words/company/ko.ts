import { ADULT_AGE } from "../../account-rules.ts";
import type { CompanyWordsShape } from "./shape.ts";

const plays = "모든 게임은 공개하기 전에 사람이 플레이해 봐요.";
const ages = `Ruken은 ${ADULT_AGE}세 이상이 쓸 수 있어요.`;
const floorFifty = "Floor Fifty: 해 질 녘 도시 위에서 발판을 튀어 오르는 레이서들";

export const words = {
  /** Who looks at a game, said two ways as in ../makerpages/ko.ts. check.ts picks. */
  looks: {
    person: "통과하는 게임은 모두 사람이 플레이해 봐요. 그러지 않고 공개되는 게임은 없어요.",
    ai: "Ruken AI가 먼저 보고, 시작되지 않거나 광고가 있는 게임처럼 분명히 안 되는 것만 거절해요. 나머지는 모두 사람이 플레이해 봐요.",
  },
  see: "게임 보기",
  join: "무료로 가입하기",
  choose: "게임을 고르는 방법",
  floorFifty,
  about: {
    title: "소개 - Ruken",
    description: "Ruken은 짧고 재미있는 게임을 찾아 브라우저에서 바로 플레이하는 곳이에요.",
    headline: "Ruken이란?",
    intro: `Ruken은 짧고 재미있는 게임을 찾아 브라우저에서 바로 플레이하는 곳이에요. ${plays}`,
    anyone: "게임을 잘 몰라도 괜찮아요.",
    ages,
    short:
      "버스에서, 소파에서, 쉬는 시간에 하기 좋은 짧고 좋은 게임이에요. 먼저 몇 초만 보고, 마음에 드는 게임을 해 보세요. 5분이든 한 시간이든, 언제든 멈출 수 있어요.",
    /** The sentence from `looks` comes before `getsIn`. */
    picky: "까다롭게 고르는 이유",
    getsIn: "좋은 게임만 공개돼요. 그래서 통과한 게임은 특별해요.",
    who: "게임을 만드는 사람들",
    makers:
      "제작자들이 만들어요. 게임은 계속 제작자의 것이에요. Ruken도 직접 게임 8개를 만들고 있어요. 출시되면 로그인 없이 영원히 무료예요.",
    forMakers: "제작자 안내",
    never: "Ruken이 절대 하지 않는 일",
    // Help says these four in the same words.
    nevers: [
      "Ruken에는 광고가 없어요.",
      "데이터를 팔지 않아요.",
      "돈을 내고 게임을 피드 위로 올릴 수 없어요.",
      "플레이와 좋아요를 비롯해 표시하는 모든 숫자는 실제 사람에게서 나와요.",
    ],
    open: "투명하게 만들어요.",
    code: "Ruken 코드의 대부분은 GitHub에 있어서 누구나 읽을 수 있어요. 피드에 나올 게임을 고르고 부정행위를 막는 부분만 공개하지 않아요.",
    seeCode: "GitHub에서 코드 보기",
    github: "https://github.com/RukenApp/Ruken",
    close: "직접 확인해 보세요.",
  },
  news: {
    title: "소식 - Ruken",
    headline: "소식",
    intro: "Ruken의 새로운 소식이에요.",
    postTitle: (name: string) => `${name} - Ruken`,
    /** `main` is what each post's blue button says, and `more` its last link. posts.ts says where both go. */
    posts: {
      friends: {
        title: "나만의 페이지, 그리고 친구",
        line: "나를 팔로우하는 사람을 팔로우하면 친구가 돼요.",
        main: "내 페이지 만들기",
        text: [
          "이제 Ruken의 모든 사람에게 이름, 사진, 한 줄 소개가 있는 페이지가 생겼어요. 내 페이지는 언제든 내릴 수 있어요.",
          "나를 팔로우하는 사람을 팔로우하면 친구가 돼요. 친구끼리는 게임을 보낼 수 있어요. 지금 무엇을 플레이하는지도 볼 수 있는데, 설정에서 끌 수 있어요.",
          "누구든 뮤트하거나 차단할 수 있어요. 상대에게는 절대 알리지 않아요.",
        ],
      },
      open: {
        title: "Ruken이 열렸어요",
        line: "브라우저에서 하는 짧고 재미있는 게임. 공개하기 전에 사람이 모두 플레이해 봐요.",
        main: "게임 보기",
        more: "게임을 고르는 방법",
        text: [
          "Ruken이 ruken.io 에서 열렸어요. 짧고 재미있는 게임을 찾아 휴대폰, 태블릿, 컴퓨터의 브라우저에서 바로 플레이하는 곳이에요.",
          `${plays} 광고도 없고 다운로드할 것도 없어요.`,
          "첫 게임은 Floor Fifty예요. 더 높이 튀어 오르고, 함께 달려 보세요.",
          "정식 출시 전까지 무료로 가입할 수 있고, 카드를 요구하지 않아요.",
        ],
      },
      studio: {
        title: "스튜디오에서 게임을 보내세요",
        line: "한 단계씩 게임을 추가하고, 해 보고, 검토를 요청하세요.",
        main: "내 게임 보내기",
        more: "제작자 안내서 읽기",
        text: [
          "이제 제작자가 스튜디오에서 게임을 보낼 수 있어요. 게임 이름, GitHub에 있는 파일, 플레이하는 클립, 포함된 내용을 하나씩 물어봐요.",
          "먼저 게임을 해 본 다음 ‘검토 요청하기’를 누르면 돼요. 사람이 플레이해 보기 전에는 아무것도 공개되지 않아요. 고칠 것이 있으면 무엇을 고쳐야 하는지 메모에 적혀 있어요.",
        ],
      },
    },
  },
  press: {
    title: "언론 자료 - Ruken",
    headline: "언론 자료",
    intro: "바로 쓸 수 있는 이름, 색상, 화면이에요.",
    short: "한 문단으로 보는 Ruken",
    copy: "이 글 복사",
    paragraph: `Ruken은 짧고 재미있는 게임을 위한 웹사이트예요. 게임을 찾아 휴대폰, 태블릿, 컴퓨터의 브라우저에서 바로 플레이해요. ${plays} ${ages} 광고는 없어요. Ruken은 정식 출시 전까지 무료예요. Ruken도 직접 게임 8개를 만들고 있어요. 출시되면 로그인 없이 영원히 무료예요.`,
    know: "기본 정보",
    facts: {
      name: { label: "이름", text: "Ruken" },
      where: { label: "주소", text: "ruken.io" },
      since: "문을 연 날",
      first: { label: "첫 게임", text: "Floor Fifty" },
      age: { label: "나이", text: `${ADULT_AGE}세 이상` },
      getsIn: "게임이 통과하는 방법",
      price: { label: "가격", text: "정식 출시 전까지 무료" },
    },
    logo: "로고",
    logos: {
      white: { get: "흰색 로고", alt: "흰색 Ruken 로고" },
      green: { get: "초록색 로고", alt: "초록색 Ruken 로고" },
      icon: { get: "아이콘", alt: "Ruken 아이콘" },
    },
    colours: "색상",
    /** By their names in src/lib/ui/tokens.css, which has their codes. */
    named: {
      felt: "짙은 청록회색",
      "felt-raised": "탁한 초록",
      pay: "파랑",
      "pay-light": "옅은 왕실 파랑",
      sage: "회청록",
      chalk: "흰색",
    },
    screens: "화면",
    taken: (day: string) => `${day} ruken.io 에서 찍음`,
    shots: {
      "home-computer": {
        line: "컴퓨터에서 본 첫 페이지",
        alt: "Ruken의 추천 게임 Floor Fifty가 나오는 컴퓨터의 첫 페이지",
      },
      "feed-computer": { line: "컴퓨터에서 본 피드", alt: "Floor Fifty가 나오는 컴퓨터의 피드 화면" },
      "game-computer": { line: "컴퓨터에서 본 게임 페이지", alt: "컴퓨터에서 본 Floor Fifty 페이지" },
      "maker-computer": { line: "컴퓨터에서 본 제작자 페이지", alt: "컴퓨터에서 본 Floor Fifty 제작자의 페이지" },
      "home-phone": {
        line: "휴대폰에서 본 첫 페이지",
        alt: "Ruken의 추천 게임 Floor Fifty가 나오는 휴대폰의 첫 페이지",
      },
      "feed-phone": { line: "휴대폰에서 본 피드", alt: "Floor Fifty가 나오는 휴대폰의 피드 화면" },
      "game-phone": { line: "휴대폰에서 본 게임 페이지", alt: "휴대폰에서 본 Floor Fifty 페이지" },
      "maker-phone": { line: "휴대폰에서 본 제작자 페이지", alt: "휴대폰에서 본 Floor Fifty 제작자의 페이지" },
    },
  },
  licenses: {
    title: "라이선스 - Ruken",
    description: "Ruken을 만드는 데 쓴 다른 사람들의 코드, 글꼴, 아이콘과 그 라이선스예요.",
    headline: "다른 사람들의 작업으로 만들었어요",
    intro:
      "Ruken은 다른 사람들이 공유한 코드, 글꼴, 아이콘으로 만들었어요. 모두 고마워요. 이름과 라이선스는 여기에 있어요.",
    site: { title: "웹사이트", text: "Ruken을 열 때 브라우저가 내려받는 것들이에요.", way: "웹사이트 목록 읽기" },
    computer: {
      title: "컴퓨터 앱",
      text: "Windows, Mac, Linux용 Ruken에 들어 있는 것들이에요.",
      way: "컴퓨터 앱 목록 읽기",
    },
    phone: { title: "Android 앱", text: "Android 휴대폰용 Ruken에 들어 있는 것들이에요.", way: "Android 앱 목록 읽기" },
    code: {
      title: "Ruken의 코드",
      text: "대부분 GitHub에 있고 누구나 읽을 수 있어요. 무엇을 해도 되는지는 그곳의 라이선스에 나와 있어요.",
      way: "GitHub에서 코드 보기",
    },
    names: {
      title: "이름과 로고",
      text: "Ruken에 나오는 다른 회사의 이름과 로고는 그 회사의 것이에요. 여기에 있다고 해서 우리와 함께 일한다는 뜻은 아니에요.",
    },
  },
} satisfies CompanyWordsShape;
