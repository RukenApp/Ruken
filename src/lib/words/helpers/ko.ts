import { agoIn } from "../relative-time.ts";
import type { HelperWords } from "./shape.ts";

export const words = {
  locale: "ko", ago: agoIn("ko", "방금"),
  page: {
    title: "AI 도우미와 키", line: "여기서 할 수 있는 일은 AI 도우미도 할 수 있어요. 게임 추가, 질문에 답하기, 보내기, 통계 보기까지요.", back: "내 스튜디오",
    set: {
      signIn: "npx @ruken/cli sign-in", mcp: "npx @ruken/cli mcp", copy: "복사",
      title: "AI 도우미 설정하기", one: "1. AI 도우미가 있는 컴퓨터에서 이 명령어를 한 번 입력하세요. Ruken에서 ‘네’를 누르고 무엇을 할 수 있는지 골라요:", two: "2. AI 도우미의 도구를 추가하는 곳에 이것을 붙여 넣으세요:",
      three: "3. 원하는 것을 말해 보세요. 예: “Moss Runner의 최신 버전을 보내고 새 소식을 올려 줘.”",
    },
    keys: "키", keysLine: (maker: string) => `키가 있으면 도우미나 스크립트가 ${maker} 대신 일할 수 있어요. 내가 거기서 할 수 있는 일보다 더 많이 할 수는 없어요. 내 키는 나만 보고 삭제할 수 있고, 어떤 키가 무엇을 바꿨는지는 기록에 나와요.`, own: "내 게임", none: "아직 키가 없어요.",
    make: "키 만들기", remove: "삭제", removeOf: (name: string) => `${name} 키 삭제`, copy: "키 복사",
    made: "키를 만들었어요. 한 번만 보여 드리니 지금 복사해 주세요.", fresh: "신규", used: (ago: string) => `${ago} 사용`, unused: (ago: string) => `${ago} 만듦, 아직 사용 안 함`, stopped: "90일 동안 쓰지 않아서 정지됨",
    script: "팀이 큰가요? 같은 명령어를 직접 만든 스크립트에서도 쓸 수 있어요. RUKEN_KEY에 키를 넣어 주세요.",
    computers: "모든 일을 할 수 있게 허락한 컴퓨터는 설정에 있어요.", see: "내 컴퓨터",
  },
  /** What a key can do. The three are the roles of a team. */
  role: { owner: "소유자", edit: "편집 가능", numbers: "통계 보기 가능" },
  roleLine: { owner: "가격, 게임 보내기, 팀까지 그곳의 모든 것을 다룰 수 있어요.", edit: "게임 페이지, 클립, 소식, 업적, 토론을 다뤄요. 스튜디오에서는 검토를 요청하기 전에 소유자에게 승인을 받아요.", numbers: "통계와 리뷰만 봐요. 아무것도 바꿀 수 없어요." },
  editOwn: "게임 페이지, 클립, 소식, 업적, 토론을 다뤄요. 바뀐 내용의 검토 요청은 내가 직접 해요.", ownerOwn: "가격과 게임 보내기까지 그곳의 모든 것을 다룰 수 있어요.",
  make: { title: "키 만들기", name: "어디에 쓸 키인가요?", example: "예: 빌드용 컴퓨터", can: "할 수 있는 일", go: "키 만들기", busy: "만드는 중" },
  remove: { ask: (name: string) => `${name} 키를 삭제할까요?`, line: "이 키를 쓰는 것은 바로 멈춰요. 새 키는 언제든 만들 수 있어요.", yes: "삭제", keep: "남겨 두기", busy: "삭제하는 중", done: "키를 삭제했어요" },
  github: {
    title: "GitHub에서 새 버전 보내기", on: "공개 중인 게임의 새 파일을 GitHub에 올리면 약 한 시간 안에 검토를 요청해요. 그 게임에 내가 처리할 다른 일이 남아 있는 동안에는 아무것도 보내지 않아요.",
    agree: "제작자 계약이 바뀌어서 지금은 아무것도 보내지 않아요. 직접 게임을 한 번 보내고 계약에 동의해 주세요.",
    off: "꺼짐. GitHub에 올린 새 파일은 ‘버전’에서 직접 보낼 때까지 기다려요.", by: (name: string) => `${name} 님이 켰어요.`, only: "소유자만 바꿀 수 있어요.",
  },
  /** The page that lets a computer in, where someone picks what it may do. */
  let: {
    can: "할 수 있는 일", all: "내가 할 수 있는 모든 일", allLine: "내 게임과 내가 속한 모든 스튜디오에서, 그리고 플레이어로서 나와 똑같이 할 수 있어요. 알림함과 게임 라이브러리를 보고 내 이름으로 글을 올릴 수 있어요.", for: (maker: string) => `다른 선택지는 ${maker}에만 적용돼요. ‘AI 도우미와 키’에서 언제든 삭제할 수 있어요.`,
    done: "이 페이지를 닫고 터미널로 돌아가도 돼요.", see: "내 키 보기",
  },
  wrong: {
    name: "키를 어디에 쓸지 적어 주세요.", long: "60자까지 쓸 수 있어요.", many: "너무 많이 시도했어요. 한참 기다렸다가 다시 시도해 주세요.", full: "키가 20개 있어요. 먼저 하나를 삭제해 주세요.", gone: "이제 여기서 그 키를 만들 수 없어요.",
    signedOut: "로그아웃됐어요. 다시 로그인한 다음 한 번 더 시도해 주세요.", failed: "저장하지 못했어요. Wi-Fi나 데이터를 확인하고 다시 시도해 주세요.",
  },
  cli: {
    no: "이 키로는 할 수 없어요. 제작자 하나, 역할 하나에만 쓸 수 있는 키예요. ruken.io/make/studio/keys 페이지를 확인해 주세요.", none: "아직 키가 없어요.", role: "할 수 있는 일을 골라 주세요: --role edit 또는 --role numbers. 모든 것을 할 수 있는 키는 사이트에서만 만들 수 있어요.",
    noKey: "그 이름의 키가 없어요. 다음 명령어로 볼 수 있어요: ruken keys", two: "그 이름의 키가 둘 이상 있어요. ruken.io/make/studio/keys 페이지에서 삭제해 주세요.",
  },
} satisfies HelperWords;
