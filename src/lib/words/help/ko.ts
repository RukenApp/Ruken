import { words as maker } from "../maker/ko.ts";
import { words as joining } from "../joining/ko.ts";
import type { HelpWordsShape } from "./shape.ts";

// Buttons and menus of phones, computers and QuickTime Player are named as their own Korean versions name them. The menus of game engines stay in English.
const clips = [maker.studio.play, maker.media.clipsFull, maker.media.types, maker.media.videoSize, maker.media.rules];
const code = "Ruken은 인증번호를 절대 물어보지 않아요. 아무에게도 알려 주지 마세요.";
const signIn = { label: "로그인", href: "/sign-in" };
const studio = { label: "스튜디오 열기", href: "/make" };
const settings = { label: "설정 열기", href: "/settings" };
const first = "Ruken은 사람들이 웹 게임을 찾아 플레이하는 곳이에요. 내 게임을 올리는 방법을 알려 드려요.";
const record = "휴대폰이나 컴퓨터로 화면을 녹화하면서 게임을 플레이하세요.";

export const words = {
  locale: "ko",
  privacy: "어떤 정보를 보관하는지 읽어 보기",
  title: "무엇을 도와드릴까요?",
  search: "도움말 검색",
  often: "자주 묻는 질문",
  none: "검색 결과가 없어요",
  reset: "주제로 돌아가기",
  more: "더 알아보기",
  topics: {
    "signing-in": "로그인",
    playing: "게임 플레이",
    buying: "구매와 멤버십",
    making: "게임 만들기",
    safety: "안전하게 쓰기",
  },
  pay: "제작자가 돈을 받는 방식 보기",
  home: "도움말로 가기",
  missing: "그 답을 찾지 못했어요",
  moved: "옮겨졌을 수 있어요. 도움말을 검색하거나 주제를 골라 주세요.",
  /** Only where the help chat is open. */
  ask: {
    title: "아직 해결되지 않았나요?",
    line: "Ruken에 물어보세요. Ruken 도우미가 먼저 답하고, 필요하면 사람이 이어받아요.",
    button: "Ruken에 물어보기",
  },
  changed: (day: string) => day + "에 마지막으로 업데이트됨",
  answers: {
    acode: {
      title: "인증번호를 받지 못했어요",
      lines: [
        "이메일이 맞는지 확인해 주세요.",
        "이메일로 받는다면 스팸함도 확인해 주세요.",
        "‘다시 보내기’를 누르세요.",
      ],
      note: code,
      action: signIn,
    },
    aforgot: {
      title: "비밀번호를 잊어버렸어요",
      lines: [
        "로그인 화면에서 ‘비밀번호를 잊었나요?’를 누르세요.",
        "이메일을 입력하면 인증번호를 보내 드려요.",
        "인증번호를 입력한 다음 새 비밀번호를 정하세요.",
      ],
      note: code,
      action: signIn,
    },
    atries: {
      title: "너무 많이 시도했다고 나와요",
      lines: ["조금 기다렸다가 다시 시도해 주세요.", "인증번호를 보내기 전에 이메일이 맞는지 확인해 주세요."],
      note: "다른 사람이 비밀번호나 인증번호를 추측하지 못하게 계정을 지키기 위한 거예요.",
      action: signIn,
    },
    anewnum: {
      title: "전화번호가 바뀌었어요",
      lines: [
        "아직 로그인되어 있는 휴대폰이나 컴퓨터를 쓰세요.",
        "‘설정’을 열고 ‘전화번호’를 누르세요.",
        "비밀번호를 입력한 다음, 새 번호와 그 번호로 받은 인증번호를 입력하세요.",
      ],
      note: "번호가 바뀌었다고 이전 번호로도 문자를 보내요.",
      action: settings,
    },
    anemail: {
      title: "이메일로 로그인하고 싶어요",
      lines: [
        "‘설정’을 열고 ‘이메일’을 누르세요.",
        "비밀번호를 입력한 다음, 이메일과 그 이메일로 받은 인증번호를 입력하세요.",
        "그다음부터는 이메일로 로그인하세요.",
      ],
      note: "전화번호로 가입했나요? 먼저 로그인 화면에서 ‘전화번호로 가입했어요’를 누르세요. 그런 다음 이메일을 추가하세요.",
      action: settings,
    },
    "account-paused": {
      title: "계정이 정지됐어요",
      lines: [
        "지금은 계정을 쓸 수 없어요. Ruken을 열면 이유와 끝나는 날을 볼 수 있어요.",
        "그날이 되면 저절로 다시 열려요. 따로 할 일은 없어요.",
        "내가 만든 것은 그대로 남아 있어요.",
        "결정이 잘못됐다고 생각하면 ‘재검토 요청’을 누르세요.",
      ],
    },
    "get-into-ruken": {
      title: "Ruken에 어떻게 들어가나요?",
      lines: [
        "Ruken은 지금 비공개 베타예요. 계정을 만들려면 초대가 필요해요.",
        "‘대기 명단에 등록하기’를 누르고 연락처를 남겨 주세요. 차례가 되면 초대를 보내 드려요.",
        "초대를 받았다면 링크를 열고 거기에서 가입하세요.",
        "기다리는 동안 피드의 클립을 볼 수 있어요.",
      ],
      action: { href: "/sign-up", label: "대기 명단에 등록하기" },
    },
    "report-something": {
      title: "어떻게 신고하나요?",
      lines: [
        "게임을 신고하려면 게임 페이지에서 ‘이 게임 신고하기’를 누르세요. 플레이 중에는 메뉴를 열고 ‘문제 신고하기’를 누르세요.",
        "페이지를 신고하려면 그 페이지에서 ‘더 보기’를 누른 다음 ‘이 페이지 신고하기’를 누르세요.",
        "무엇이 문제인지 고르고 ‘신고 보내기’를 누르세요.",
        "누가 신고했는지는 아무에게도 알리지 않아요.",
        "계정이 없어도 아래 버튼으로 문의할 수 있어요.",
      ],
      note: "지금 누군가 위험하다면 먼저 지역 긴급 전화번호로 전화하세요.",
      action: { href: "/contact", label: "Ruken에 문의하기" },
    },
    "block-someone": {
      title: "누군가를 차단하거나 뮤트하려면?",
      lines: [
        "그 사람의 페이지를 열고 ‘더 보기’를 누르세요.",
        "‘차단’을 누르세요. 덜 보고 싶을 뿐이라면 ‘뮤트’를 누르세요. 상대에게는 알리지 않아요.",
        "되돌리려면 설정을 열고 ‘사람’을 누르세요.",
      ],
    },
    "got-a-warning": {
      title: "경고를 받았어요",
      lines: [
        "경고는 내가 올린 것이 Ruken 규칙을 어겼다는 뜻이에요. 무엇이 왜 문제인지는 알림에 적혀 있어요.",
        "아직 정지된 것은 없어요. 다음번에는 계정이 7일, 그다음에는 30일 동안 정지돼요. 그 뒤에는 영구히 닫힐 수 있어요.",
        "각각 1년이 지나면 더는 세지 않아요.",
        "결정이 잘못됐다고 생각하면 알림에서 ‘재검토 요청’을 누르세요. 한 번 할 수 있어요.",
      ],
      action: { href: "/rules", label: "Ruken 규칙 읽기" },
    },
    "delete-my-account": {
      title: "계정을 삭제하려면?",
      lines: [
        "설정을 열고 ‘계정 삭제’를 누르세요.",
        "14일 안에 마음을 바꿀 수 있어요. 계정을 지키려면 그 전에 다시 로그인하세요.",
        "그 뒤에는 계정이 영구히 사라지고, 되살릴 수 없어요.",
      ],
      action: settings,
    },
    astart: {
      title: "게임이 시작되지 않아요",
      lines: [
        "Wi-Fi나 데이터를 확인해 주세요.",
        "‘다시 시도’를 누르세요.",
        "그래도 시작되지 않으면 ‘제작자에게 알리기’를 누르세요.",
      ],
      action: { href: "/feed", label: "피드로 가기" },
    },
    "not-out-yet": {
      title: "아직 출시되지 않은 게임은 어떻게 플레이하나요?",
      lines: [
        "게임 페이지에 출시일이 나와요. ‘위시리스트’를 누르면 출시될 때 알려 드려요.",
        "출시 전에 먼저 해 볼 수 있게 해 주는 제작자도 있어요. ‘플레이테스트 신청’이 보이면 눌러 보세요. 뽑히면 알려 드리고, 남들보다 먼저 플레이할 수 있어요.",
        "위시리스트에 담거나 플레이테스트를 신청한 게임은 ‘나’의 ‘게임 라이브러리’에 있어요.",
      ],
    },
    apad: {
      title: "게임패드는 어떻게 쓰나요?",
      lines: [
        "휴대폰, 태블릿, 컴퓨터에 게임패드를 연결하세요.",
        "아무 버튼이나 누르세요. 지금 고를 수 있는 것에 테두리가 보여요.",
        "작은 게임패드 버튼을 누르면 버튼마다 무엇을 하는지 볼 수 있어요.",
      ],
    },
    "what-does-ruken-cost": {
      title: "Ruken은 얼마인가요?",
      lines: [joining.beta, joining.price],
      action: { href: "/join", label: joining.title },
    },
    mblack: {
      title: "내 게임이 검은 화면으로 나와요",
      lines: [
        "스튜디오에서 내 게임을 여세요. ‘먼저 해 보기’에서 ‘플레이하기’를 누르세요.",
        "고른 폴더의 맨 위에 index.html 파일이 있는지 확인하세요.",
        "index.html 안의 파일 이름을 확인하세요. /game.js 같은 이름은 앞의 슬래시를 빼세요.",
      ],
      action: studio,
    },
    msent: {
      title: "왜 내 게임을 돌려보냈나요?",
      lines: [
        "스튜디오에서 내 게임을 여세요. 무엇을 고쳐야 하는지 메모에 적혀 있어요.",
        "빨간색으로 표시된 곳을 고치세요.",
        "게임으로 돌아와서 ‘다시 보내기’를 누르세요.",
      ],
      action: studio,
    },
    "why-we-check-games": {
      title: maker.rooms.whyCheck,
      lines: [
        "모든 게임은 공개하기 전에 사람이 플레이해 봐요. 플레이어가 게임 페이지에서 본 그 게임을 받게 하고 싶어서예요.",
        "잘 시작되는지, 진짜 게임인지, 게임 페이지와 맞는지, 약관에서 금지하는 것이 없는지 확인해요.",
        "새 게임이라면 스튜디오에서 다음 발표일을 확인하세요. " + maker.checks.decisions,
        "스튜디오에서 게임을 열면 결과를 볼 수 있어요. 통과하면 공개할 수 있어요. 돌려보낼 때는 고쳐서 다시 보낼 수 있도록 이유를 알려 드려요.",
      ],
      action: studio,
    },
    // Only where somebody can be paid (src/features/pages/help/articles.ts).
    mpaid: {
      title: "돈은 언제 받나요?",
      lines: [
        "한 달에 한 번, 15일부터 지난달 수익을 지급해요. 그날 은행이 쉬면 다음으로 문을 여는 날부터 지급해요.",
        "매달 10일이 되기 전에 스튜디오의 ‘수익’에서 은행 계좌나 USDC 지갑을 추가하세요. 처음에는 본인 확인과 세금 양식도 필요해요.",
        "받을 돈이 $25가 되면 지급해요. 그때까지 돈은 기다리면서 쌓여요.",
        "정산서에서 돈이 어디에서 왔는지 한 줄씩 볼 수 있어요.",
      ],
      note: "아직 18세 미만에게는 지급할 수 없어요. 돈은 안전해요.",
      action: { label: "수익 열기", href: "/studio/money" },
    },
    "how-the-feed-works": {
      title: "피드가 돌아가는 방식",
      lines: ["Ruken이 내게 보여 줄 게임을 고르는 방법이에요."],
    },
    "get-your-game-on-ruken": { title: "내 게임을 Ruken에 올리기", lines: [first], action: studio },
    "try-it-early": {
      title: "출시 전에 내 게임을 해 보게 하기",
      lines: [
        "‘언제부터 플레이할 수 있나요?’에서 ‘내가 고른 날에’를 고르세요. 먼저 게임을 검토하고, 그날이 되면 저절로 공개돼요.",
        "그때까지는 스튜디오에서 내 게임을 연 다음 ‘플레이테스터’를 여세요. 링크를 보내거나 플레이어의 신청을 받아 보세요.",
        "누군가 신청하면 거기에서 답하세요. 받아들인 사람에게는 저희가 알려 드려요.",
        "게임이 출시되는 순간 플레이테스트는 끝나요.",
      ],
      action: studio,
    },
    github: {
      title: "내 게임을 GitHub에 올리기",
      lines: ["GitHub는 게임 파일을 보관해 주는 무료 웹사이트예요. Ruken은 거기에서 게임을 복사해요."],
      action: { href: "https://github.com/new", label: "GitHub에서 저장소 만들기" },
    },
    "ruken-kit": {
      title: "Ruken에서 내 게임을 멈추고 소리 끄기",
      lines: [
        "Ruken 키트는 작은 스크립트예요. 언제 멈추고 언제 소리를 끌지 게임에 알려 줘요.",
        "아래 첫 번째 줄을 index.html에서 게임 스크립트보다 앞에 넣으세요.",
        "나머지 줄은 게임에 넣고, 게임을 멈추는 코드와 소리를 끄는 코드를 채우세요.",
        "스튜디오에서 내 게임을 여세요. ‘먼저 해 보기’에서 ‘플레이하기’를 누르세요. 일시정지하면 게임이 멈춰야 해요.",
      ],
      note: "키트를 불러오지 못해도 게임은 돌아가요.",
      action: studio,
    },
    terminal: {
      title: "터미널에서 게임 보내기",
      lines: [
        "nodejs.org에서 Node 22 이상을 설치하세요. 무료예요.",
        "아래 첫 번째 줄을 실행하세요. 브라우저가 열리면 ‘네’를 한 번만 누르세요.",
        "두 번째 줄을 내 게임 이름으로 바꿔 실행하세요. Ruken에서 쓰는 게임 주소를 알려 줘요.",
        "세 번째 줄을 그 주소와 내 .zip 파일로 바꿔 실행하세요. .zip 맨 위에 index.html 파일이 있어야 해요.",
        "터미널에서 할 수 있는 다른 일은 npx @ruken/cli help all로 볼 수 있어요.",
      ],
      note: "컴퓨터의 접근은 ruken.io/me/computers에서 언제든 없앨 수 있어요.",
      action: studio,
    },
    "record-screen": { title: "화면 녹화하기", lines: [record, ...clips] },
    // What each engine needs was read in its makers' own pages in December 2026.
    "web-game": {
      title: "웹 게임을 Ruken에 올리기",
      lines: [
        "Three.js, PixiJS, Phaser나 직접 쓴 코드로 만들었나요? 프로젝트의 빌드를 실행하세요. 많은 프로젝트에서 npm run build 명령이에요.",
        "빌드가 만든 폴더를 여세요. 이름이 dist 인 경우가 많아요. 폴더 맨 위에 index.html 파일이 있는지 확인하세요.",
        'index.html 안을 살펴보세요. 파일 이름이 슬래시로 시작하면 안 돼요. Vite를 쓴다면 vite.config.js 파일에 base: "./" 를 넣고 다시 빌드하세요.',
      ],
      action: studio,
    },
    godot: {
      title: "Godot 게임을 Ruken에 올리기",
      lines: [
        "Godot 4에서 Project, Export를 차례로 여세요. Add를 누르고 Web을 고르세요. Godot이 내보내기 템플릿을 받겠냐고 물으면 받게 해 주세요.",
        "Thread Support와 Extensions Support는 꺼 두세요.",
        "Export Project를 누르세요. 빈 폴더를 새로 만들고 게임을 그 안에 index.html 이름으로 저장하세요. 그 뒤에는 파일 이름을 바꾸지 마세요.",
      ],
      action: studio,
    },
    unity: {
      title: "Unity 게임을 Ruken에 올리기",
      lines: [
        "Unity 6에서 File, Build Profiles를 차례로 여세요. Web을 고르고 Switch Platform을 누르세요. 이전 버전에서는 Build Settings와 WebGL이에요.",
        "Web이 없나요? Unity Hub를 열고 쓰고 있는 Unity 버전에 Web Build Support를 추가하세요.",
        "Build를 누르고 새로 만든 빈 폴더를 고르세요. Unity가 그 안에 index.html, Build, TemplateData를 넣어요. 셋을 함께 두세요.",
      ],
      action: studio,
    },
    gamemaker: {
      title: "GameMaker 게임을 Ruken에 올리기",
      lines: [
        "GameMaker 오른쪽 위의 타깃 버튼을 누르고 HTML5를 고르세요. GX라는 것은 다른 것이라 여기서 작동하지 않아요.",
        "Build, Create Executable을 차례로 여세요. zip 파일로 저장하세요.",
        "zip을 열고 안에 있는 것을 모두 새로 만든 빈 폴더로 꺼내세요. index.html 파일이 있는지 확인하세요.",
      ],
      action: studio,
    },
    bevy: {
      title: "Bevy 게임을 Ruken에 올리기",
      lines: [
        "Bevy 게임은 Bevy 커뮤니티가 만든 도구인 Bevy CLI로 웹용으로 빌드해요. 먼저 설치하세요.",
        "게임 폴더에서 터미널을 열고 아래 명령을 실행하세요.",
        "게임은 target/bevy_web 안에 있는, 게임 이름과 같은 폴더에 있어요. 그 폴더 맨 위에 index.html 파일이 있는지 확인하세요.",
      ],
      action: studio,
    },
    unreal: {
      title: "Unreal 게임을 Ruken에 올리기",
      lines: [
        "Windows에서 Unreal Engine 5.9 이상이 필요해요. 웹 버전은 새로 나온 기능이에요. 먼저 아래에 연결된 Epic의 안내서를 보고 설정하세요.",
        "Blueprints로만 만들었나요? 먼저 Tools, New C++ Class에서 C++ 클래스를 하나 추가하세요. 클래스가 없으면 Unreal이 웹용으로 패키징할 수 없어요.",
        "Platforms, Package Project를 차례로 여세요. Package For에서 Wasm을 고르세요. Build Configuration에서 Shipping을 고르세요.",
        "같은 메뉴에서 Package Project를 누르고 빈 폴더를 고르세요. 그 안의 Wasm이라는 폴더가 내 게임이에요.",
        "그 Wasm 폴더를 .zip 파일로 만드세요. Wasm-Debug라는 폴더는 빼세요.",
      ],
      note: "Unreal 4에서 HTML5로 패키징한 예전 게임이 있나요? index.html 파일로 열리고 50 MB보다 큰 파일이 없다면 그것도 될 수 있어요.",
      action: studio,
    },
  },
  /** The guides for each engine share their ending, and each says what tends to go wrong with it. */
  engines: {
    title: "게임 엔진으로 만들었나요?",
    then: "이제 Ruken에 올리세요",
    ship: [
      "그 폴더 안의 모든 것을 .zip 파일로 만드세요. index.html 파일이 맨 위에 있어야 해요.",
      "스튜디오에서 게임 파일이 어디에 있는지 물으면 ‘내 컴퓨터에 있어요’를 고르세요. 그다음 .zip 파일을 고르세요. 게임이 GitHub에 있나요? 그러면 ‘GitHub에 있어요’를 고르고, 프로젝트와 index.html 파일이 있는 폴더를 고르세요.",
      "‘먼저 해 보기’에서 ‘플레이하기’를 누르세요.",
    ],
    /** Unreal's files are too big for GitHub. */
    zip: [
      "스튜디오에서 게임 파일이 어디에 있는지 물으면 ‘내 컴퓨터에 있어요’를 고르세요. 그다음 .zip 파일을 고르세요.",
      "‘먼저 해 보기’에서 ‘플레이하기’를 누르세요. 컴퓨터에서 Chrome이나 Edge를 쓰세요.",
    ],
    zipSize: "Ruken은 Unreal 게임의 파일을 하나에 200 MB까지 받아요. 게임 전체는 500 MB, 파일 1,500개까지 가능해요.",
    size: "Ruken은 파일 하나에 50 MB까지 받아요. 게임 전체는 500 MB, 파일 1,500개까지 가능해요.",
    fixes: "게임이 시작되지 않는다면",
    fix: {
      "web-game": [
        "검은 화면은 게임이 파일을 찾지 못한다는 뜻일 때가 많아요. /game.js 같은 이름은 game.js 로 써야 해요.",
        "소스 코드가 있는 폴더가 아니라 빌드가 만든 폴더를 보내세요.",
      ],
      godot: [
        "Thread Support와 Extensions Support가 꺼져 있는지 확인하고 다시 내보내세요. 이것들이 필요한 게임은 Ruken에서 실행할 수 없어요.",
        "Project Settings에서 Compatibility 렌더러를 쓰세요. 웹에서 작동하는 렌더러예요.",
        "C#으로 만든 게임은 아직 Godot 4에서 웹 버전을 만들 수 없어요.",
      ],
      unity: [
        "Player Settings에서 native C/C++ multithreading을 끄고 다시 빌드하세요. 이 기능이 필요한 게임은 Ruken에서 실행할 수 없어요.",
        "Build 폴더가 index.html 파일과 함께 들어갔는지 확인하세요.",
      ],
      gamemaker: [
        "index.html 파일이 다른 폴더 안이 아니라 .zip 파일의 맨 위에 있는지 확인하세요.",
        "show_message 를 쓰지 마세요. 이 창은 Ruken에서 열리지 않아요.",
      ],
      bevy: [
        "--bundle 을 붙여 빌드했는지 확인하세요. index.html 파일과 assets 폴더를 한데 모아 줘요.",
        "50 MB보다 큰 파일이 있나요? 게임에서 쓰지 않는 Bevy 기능을 끄고 다시 빌드하세요.",
      ],
      unreal: [
        "Chrome과 Edge에서만 실행되고, 컴퓨터에서 가장 잘 돼요. Safari와 Firefox에서는 어떤 브라우저를 써야 하는지 Ruken이 플레이어에게 알려 줘요.",
        "다른 레벨에서 시작되나요? Project Settings에서 Maps & Modes를 열고 Game Default Map을 정하세요.",
      ],
    },
    install: { label: "Bevy CLI 설치하기", href: "https://thebevyflock.github.io/bevy_cli/cli/install.html" },
    epic: {
      label: "Epic의 안내서 읽기",
      href: "https://dev.epicgames.com/documentation/en-us/unreal-engine/packaging-your-project-for-webassembly",
    },
    command: "bevy build --release web --bundle",
  },
  feed: [
    {
      title: "지금 돌아가는 방식",
      lines: [
        "모두에게 같은 피드가 보여요.",
        "새 게임은 모두 공평하게 시작해요. 새 게임은 눈에 띄도록 위쪽에 나와요. 좋은 게임은 사람들이 플레이해서 올라가요.",
        "진짜 플레이만 세요. 게임이 화면에 보이고 실제로 쓰고 있어야 해요. 가려진 탭에 켜 둔 게임은 아무것도 더하지 않아요.",
        "제작자가 자기 게임을 플레이하면 아무것도 더하지 않아요. Ruken 직원이 플레이해도 마찬가지예요.",
        "순위가 비슷한 게임은 날마다 자리를 바꿔요.",
        "모든 게임을 보면 피드가 처음부터 다시 나와요. Ruken에 게임이 하나뿐일 때는 그 게임 다음에 끝나요.",
        "성인용으로 만든 게임은 피드에 나오지 않아요.",
        "제작자에게. 게임 하나에 클립을 여러 개 추가할 수 있어요. 사람들이 클립을 보고도 ‘플레이’를 누르지 않으면 알려 드릴게요. 어떤 클립을 보고 가장 많은 사람이 플레이했는지는 스튜디오의 ‘통계’에서 볼 수 있어요.",
        "공개하지 않는 것. 피드를 속이지 못하도록 정확한 숫자는 공개하지 않아요.",
      ],
    },
    {
      title: "절대 하지 않는 일",
      lines: [
        "돈을 내고 게임을 피드 위로 올릴 수 없어요. 돈을 더 내도 아무것도 더해지지 않아요.",
        "Ruken에는 광고가 없어요.",
        "데이터를 팔지 않아요.",
        "플레이와 좋아요를 비롯해 표시하는 모든 숫자는 실제 사람에게서 나와요.",
      ],
    },
  ],
  helper: "AI 도우미에게 맡기기",
  copy: "프롬프트 복사",
  read: "프롬프트 읽기",
  copied: "복사했어요. AI 도우미에 붙여 넣으세요.",
  manual: "복사할 수 없다면 ‘프롬프트 읽기’를 열고 글을 선택해서 직접 복사하세요.",
  intro:
    "AI 코딩 도우미를 쓰나요? 이것을 복사해서 붙여 넣으세요. 도우미가 게임을 보낼 준비를 해 줘요. 그다음 Ruken에서 남은 일을 알려 줘요.",
  prompt: [
    "내 게임을 Ruken(ruken.io)에 올리도록 도와주세요. Ruken은 사람들이 웹 게임을 찾아 플레이하는 웹사이트예요. 게임을 .zip 파일이나 GitHub로 받아서 휴대폰과 컴퓨터의 웹 브라우저에서 실행해요.",
    "게임을 보낼 준비를 해 주세요. 게임 플레이 방식은 바꾸지 마세요. 무언가를 삭제하거나 공개하기 전에는 먼저 물어봐 주세요.",
    "index.html 파일에서 시작해서 웹 브라우저에서 실행되게 해 주세요. 게임 엔진으로 만들었다면 웹용(HTML5 또는 WebGL)으로 내보내 주세요.",
    "휴대폰(터치, 세로로 긴 화면)과 컴퓨터(마우스와 키보드, 가로로 넓은 화면)에서 모두 되게 해 주세요. 창 크기가 어떻든 화면에 맞아야 해요.",
    "index.html 파일을 게임 폴더 맨 위에 두세요. game.js 같은 상대 경로를 쓰세요. 링크나 Git LFS 없이 실제 파일만 쓰세요. 스크립트나 글꼴 등을 위해 게임이 어떤 웹사이트를 쓰는지 알려 주세요.",
    "index.html 파일이 맨 위에 오도록 게임을 .zip 파일로 만들어 주세요. 게임이 이미 GitHub에 있다면, 대신 저장소 이름, 브랜치, index.html 파일이 있는 폴더를 알려 주세요.",
    "게임 클립을 녹화하는 것도 도와주세요. Ruken은 이렇게 안내해요. " +
      clips.join(" ") +
      " " +
      maker.questions.pictures,
    "다 끝나면 브라우저에서 마무리하는 방법을 알려 주세요. ruken.io 에서 로그인하고, ruken.io/make 에서 스튜디오를 열고, ‘게임 추가’를 누르고, 질문에 답하고, 게임을 해 보고, 제작자 계약을 읽고, ‘검토 요청하기’를 누르면 돼요.",
  ].join("\n\n"),
  need: "필요한 것",
  needs: [
    "웹 브라우저에서 실행되는 내 게임. index.html 파일에서 시작해요.",
    ".zip 파일로 만들었거나 GitHub에 올린 내 게임.",
    "게임을 플레이하는 클립. 세로 클립은 휴대폰용, 가로 클립은 컴퓨터용이에요.",
    maker.questions.pictures,
    ...clips,
  ],
  steps: "단계별 안내",
  guide: [
    {
      title: "1. Ruken에 가입하세요",
      lines: ["이메일로 Ruken에 가입하세요. 본인 확인용 인증번호를 보내 드려요. 이미 가입했나요? 로그인하세요."],
    },
    {
      title: "2. 게임을 추가하세요",
      lines: [
        "스튜디오를 여세요. 스튜디오 이름을 정하고 ‘게임 추가’를 누르세요.",
        "게임 이름과 한 줄 소개를 써 주세요. 그다음 게임 파일을 추가하세요. 내 컴퓨터에 있으면 index.html 파일이 맨 위에 있는 .zip 파일을 고르세요. GitHub에 있으면 GitHub를 연결하고 프로젝트를 고른 다음, index.html 파일이 있는 브랜치와 폴더를 Ruken에 알려 주세요.",
        "클립과 사진을 추가하고, 플레이어에게 게임을 소개하고, 게임 종류를 고르세요. 플레이 방법, 쓰는 웹사이트, 포함된 내용을 알려 주세요. 음란물, 도박, 광고는 어떤 게임에도 넣을 수 없어요.",
        "언제부터 플레이할 수 있는지 고르세요. 먼저 해 보게 하려면 내 게임에서 ‘플레이테스터’를 열고 링크를 보내세요.",
      ],
    },
    {
      title: "3. 확인하고 보내세요",
      lines: [
        "‘먼저 해 보기’에서 ‘플레이하기’를 누르세요. 답한 내용을 확인하세요. 처음이라면 제작자 계약을 읽고 ‘동의해요’를 누르세요. ‘검토 요청하기’를 누르세요.",
      ],
    },
    {
      title: "4. 사람이 살펴볼 때까지 기다리세요",
      lines: [
        "모든 게임은 사람이 확인해요. 언제 결과를 알 수 있는지는 스튜디오의 게임 페이지에 나와요. 돌려보낼 때는 무엇을 고쳐야 하는지 적혀 있어요. 고쳐서 다시 보내세요.",
      ],
    },
    {
      title: "5. 플레이어가 찾아와요",
      lines: [
        "공개되면 ruken.io/g/your-game 처럼 게임만의 링크가 생겨요. ‘Ruken에서 보기’를 누르면 링크를 얻을 수 있어요.",
      ],
    },
  ],
  // Step 4 once Ruken's AI looks at a game first (src/features/pages/check.ts).
  aiFirst: {
    title: "4. 결과를 기다리세요",
    lines: [
      "Ruken AI가 먼저 보고, 시작되지 않거나 광고가 있는 게임처럼 분명히 안 되는 것만 거절해요. 나머지는 모두 사람이 플레이해 봐요. 언제 결과를 알 수 있는지는 스튜디오의 게임 페이지에 나와요. 돌려보낼 때는 무엇을 고쳐야 하는지 적혀 있어요. 고쳐서 다시 보내세요.",
    ],
  },
  later: "나중에 바꾸기",
  change:
    "스튜디오에서 게임을 열면 무엇이든 바꿀 수 있어요. 바꾼 내용은 사람이 확인하고, 기다리는 동안 플레이어는 이전 버전을 계속 플레이해요. 언제든 Ruken에서 게임을 내릴 수 있어요.",
  fixes: "Ruken이 게임을 시작하지 못한다면",
  fix: [maker.gameFiles.noFolder, maker.gameFiles.noIndex, "링크와 Git LFS로 저장된 파일을 실제 파일로 바꿔 주세요."],
  github: [
    "GitHub에서 무료 계정을 만드세요.",
    "새 저장소(repository)를 만드세요. GitHub에서 게임 하나를 보관하는 곳을 부르는 말이에요. 게임 이름을 붙이세요.",
    "index.html 파일이 있는 폴더 안의 모든 게임 파일을 올리세요. GitHub는 한 번에 파일을 100개까지 받아요. 더 많으면 몇 번에 나누어 올리세요.",
    "저장하세요. GitHub에서는 “Commit changes”라고 해요.",
    "Ruken으로 돌아와서 ‘GitHub 연결하기’를 누르세요.",
  ],
  folder: "게임 폴더 준비하기",
  setup: [
    "Ruken은 index.html 파일로 게임을 시작해요.",
    "먼저 내 컴퓨터에서 index.html 파일을 열어 보세요. 브라우저에서 게임이 실행되면 준비가 된 거예요.",
    "게임 제작 도구로 만들었다면 먼저 웹용으로 내보내세요. 도구에서는 “Web”이나 “HTML5”라고 할 수 있어요.",
    "index.html 파일이 다른 폴더 안에 있다면 어떤 폴더인지 Ruken에 알려 주세요. ‘어떤 폴더인가요?’에 web/build 처럼 폴더 이름을 써 주세요.",
  ],
  recording: [
    {
      title: "휴대폰이나 태블릿에서",
      devices: [
        {
          title: "iPhone 또는 iPad",
          lines: [
            "‘설정’을 열고 ‘제어 센터’를 누르세요. ‘화면 기록’을 추가하세요.",
            "화면 오른쪽 위 모서리에서 아래로 쓸어내리세요. 홈 버튼이 있는 휴대폰에서는 아래에서 위로 쓸어올리세요.",
            "동그란 기록 버튼을 누르세요. 셋을 셀 때까지 기다리세요.",
            "게임을 열고 플레이하세요.",
            "다시 쓸어내리고 기록 버튼을 눌러 멈추세요. 영상은 ‘사진’에 있어요.",
          ],
        },
        {
          title: "Android 휴대폰",
          lines: [
            "화면 위에서 아래로 쓸어내리세요. 필요하면 한 번 더 쓸어내리세요.",
            "‘화면 녹화’를 고르세요. ‘스크린 레코더’라고 하는 휴대폰도 있어요.",
            "‘시작’을 누르세요.",
            "게임을 열고 플레이하세요.",
            "쓸어내리고 ‘중지’를 누르세요. 영상은 ‘사진’이나 ‘갤러리’에 있어요.",
          ],
        },
      ],
    },
    {
      title: "컴퓨터에서",
      devices: [
        {
          title: "Windows 컴퓨터",
          lines: [
            "브라우저에서 게임을 여세요.",
            "Windows 키와 G 키를 함께 누르세요. 게임 바가 열려요.",
            "세로 영상을 찍으려면 먼저 브라우저 창을 휴대폰 화면처럼 세로로 길게 만드세요. 가로 영상을 찍으려면 가로로 넓게 만드세요.",
            "‘캡처’를 고른 다음 동그란 녹화 버튼을 누르세요.",
            "게임을 플레이한 다음 중지 버튼을 누르세요. 영상은 ‘동영상’ 폴더의 ‘캡처’ 안에 있어요.",
          ],
        },
        {
          title: "Mac",
          lines: [
            "브라우저에서 게임을 여세요.",
            "Shift, Command, 5 키를 함께 누르세요.",
            "가로 영상을 찍으려면 ‘전체 화면 기록’을 고른 다음 ‘기록’을 누르세요.",
            "세로 영상을 찍으려면 대신 ‘선택 부분 기록’을 고르세요. 상자를 휴대폰 화면처럼 세로로 길어질 때까지 끌어서 맞춘 다음 ‘기록’을 누르세요.",
            "게임을 플레이한 다음 화면 위쪽의 중지 버튼을 누르세요.",
            "영상은 데스크탑에 있어요. Ruken은 이 형식의 파일도 받아요.",
          ],
        },
      ],
    },
    {
      title: "파일이 너무 큰가요?",
      devices: [
        {
          title: "휴대폰 또는 태블릿",
          lines: [
            "‘사진’에서 영상을 여세요.",
            "‘편집’을 누르세요.",
            "아래쪽 막대의 양 끝을 안쪽으로 끌어서 원하는 부분만 남기세요.",
            "‘완료’를 누르세요. 저장됐어요.",
          ],
        },
        {
          title: "QuickTime Player",
          lines: [
            "QuickTime Player에서 영상을 여세요. 모든 Mac에 들어 있어요.",
            "‘편집’에서 ‘다듬기’를 고르세요.",
            "노란색 양 끝을 안쪽으로 끈 다음 ‘다듬기’를 누르세요.",
            "‘파일’에서 ‘저장’을 고르세요.",
          ],
        },
      ],
    },
  ],
} satisfies HelpWordsShape;
