import type { MessageWords } from "./shape.ts";

// A text in Korean is at most 134 characters with its link (src/features/accounts/text-words.ts). `site` is the site's address.
export const words = {
  locale: "ko",
  letIn: {
    subject: "이제 Ruken을 시작할 수 있어요",
    button: "로그인",
    body: (site: string) => `Ruken: 이제 들어올 수 있어요. 로그인하고 플레이하세요: ${site}/sign-in`,
  },
  onList: {
    subject: "Ruken 대기 명단에 등록됐어요",
    button: "클립 보기",
    body: (site: string) =>
      `대기 명단에 등록됐어요. 조금씩 초대하고 있어요. 차례가 되면 이메일로 알려 드릴게요. 기다리는 동안 모든 클립을 볼 수 있어요: ${site}/feed`,
  },
  already: {
    subject: "이미 Ruken 계정이 있어요",
    button: "로그인",
    body: (site: string) =>
      `Ruken: 이미 Ruken 계정이 있어요. 로그인하거나 비밀번호를 새로 정해 주세요: ${site}/sign-in`,
  },
  passwordChanged: {
    subject: "Ruken 비밀번호가 바뀌었어요",
    button: "새 비밀번호 정하기",
    body: (site: string) =>
      `Ruken: 비밀번호가 바뀌어 모든 기기에서 로그아웃했어요. 본인이 바꾸지 않았다면 새 비밀번호를 정해 주세요: ${site}/forgot-password`,
  },
  deleting: {
    subject: "Ruken 계정이 삭제될 예정이에요",
    button: "계정 유지하기",
    body: (site: string) =>
      `Ruken: 14일 뒤 계정이 삭제돼요. 계정을 유지하고 싶거나 본인이 요청하지 않았다면 그 전에 로그인하세요: ${site}/sign-in`,
  },
  newSignIn: {
    subject: "Ruken에 새로 로그인했어요",
    button: "새 비밀번호 정하기",
    device: { phone: "휴대폰", tablet: "태블릿", computer: "컴퓨터" },
    body: (site: string, where: string) =>
      `Ruken: 계정에 새로 로그인했어요(${where}). 본인이 아니라면 새 비밀번호를 정해 주세요: ${site}/forgot-password`,
  },
  signInPaused: {
    subject: "Ruken 로그인이 잠시 멈췄어요",
    button: "새 비밀번호 정하기",
    body: (site: string) =>
      `Ruken: 비밀번호를 너무 많이 틀려서 한 시간 동안 로그인할 수 없어요. 본인이 한 일이 아니라면 새 비밀번호를 정해 주세요: ${site}/forgot-password`,
  },
  phoneChanged: {
    subject: "Ruken 전화번호가 바뀌었어요",
    body: (site: string) => `Ruken 전화번호가 바뀌었어요. 본인이 바꾸지 않았다면 ${site} 에서 도움을 받으세요.`,
  },
  emailChanged: {
    subject: "Ruken 이메일이 바뀌었어요",
    body: (site: string) => `Ruken 이메일이 바뀌었어요. 본인이 바꾸지 않았다면 ${site} 에서 도움을 받으세요.`,
  },
  /** `name` is the teen's first name as they typed it. */
  parent: {
    button: "답하기",
    subject: (name: string) => `${name} 님이 Ruken 동의를 요청했어요`,
    body: (name: string, link: string) =>
      `자녀 ${name} 님이 취향을 파악해 주는 Ruken 피드를 요청했어요. 동의하는지 알려 주세요: ${link}`,
  },
  code: {
    subject: "Ruken 인증번호",
    body: (code: string) =>
      `Ruken 인증번호: ${code}. 본인 확인용이고 10분 동안 쓸 수 있어요. 아무에게도 알려 주지 마세요. 요청한 적이 없다면 아무것도 하지 않아도 돼요.`,
  },
  /** STOP is what Twilio listens for, in every language. */
  texts: {
    playtest: (game: string, link: string) =>
      `Ruken: ${game} 플레이테스트에 참여하게 됐어요. ${link} 그만 받으려면 STOP이라고 답장하세요.`,
    extra: (maker: string, extra: string, game: string, link: string) =>
      `Ruken: ${maker} 님이 ${game}에 추가 콘텐츠를 올렸어요: ${extra}. ${link} 그만 받으려면 STOP이라고 답장하세요.`,
    wishlist: (game: string, link: string) =>
      `Ruken: 위시리스트에 있는 ${game} 게임이 출시됐어요. ${link} 그만 받으려면 STOP이라고 답장하세요.`,
    answer: (link: string) => `Ruken: Ruken 직원이 답했어요. ${link} 그만 받으려면 STOP이라고 답장하세요.`,
  },
} satisfies MessageWords;
