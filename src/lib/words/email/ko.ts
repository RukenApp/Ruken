import type { EmailWords } from "./shape.ts";

export const words = {
  wrong: "이메일 주소가 잘못된 것 같아요. 확인하고 다시 시도해 주세요.",
  way: "전화번호 또는 이메일",
  ways: { phone: "전화번호", email: "이메일" },
  live: "사는 곳",
  changeCountry: "나라 바꾸기",
  noTexts: (country: string) => `아직 문자를 보낼 수 없는 나라예요: ${country}.`,
  emailOnly: "이메일만 가능",
  texts: "중국에서는 문자가 도착하지 않을 때가 많아요.",
  useEmail: "이메일 쓰기",
  byPhone: "전화번호로 가입했어요",
  phoneWrong:
    "비밀번호가 맞지 않아요. 다시 시도해 주세요. 잊으셨나요? 지금은 문자로 코드를 보낼 수 없으니, 추가한 이메일을 사용해 주세요.",
  /** The getting-in cards for someone who picked Email. What isn't here reads the same. */
  gettingIn: {
    title: { code: "인증번호를 입력해 주세요", parentsent: "부모님께 이메일을 보냈어요" },
    phoneHint: "내 이메일",
    text: "이메일로 인증번호 받기",
    texting: "이메일 보내는 중",
    hint: (age: number) => `이메일로 인증번호를 보내 드려요. ${age}세 이상이어야 해요.`,
    sent: (email: string) => `${email} 주소로 6자리 인증번호를 보냈어요. 안 왔나요? 스팸함을 확인해 주세요.`,
    sentIf: (email: string) =>
      `${email} 주소를 쓰는 Ruken 계정이 있다면 6자리 인증번호를 보냈어요. 안 왔나요? 스팸함을 확인하거나 다른 이메일로 해 보세요.`,
    resentIf: "계정이 있다면 새 인증번호를 보냈어요. 가장 최근 이메일에 있는 번호를 입력해 주세요.",
    taken: "이미 계정이 있는 이메일이에요.",
    nophone: "이 이메일로 만든 계정이 아직 없어요. 이메일을 확인하거나 계정을 만들어 주세요.",
    locked:
      "너무 많이 틀렸어요. 계정을 지키기 위해 이메일로 인증번호를 보내 드릴게요. 그다음 새 비밀번호를 정해 주세요.",
    guessed: "사는 곳을 확인해 주세요. 틀렸다면 고쳐 주세요.",
    parentPhone: "부모님 이메일",
    own: "본인 이메일이에요. 부모님 이메일을 입력해 주세요.",
    parentFailed: "그 주소로 이메일을 보내지 못했어요. 주소를 확인하고 다시 시도해 주세요.",
    parent: "부모님께 이메일 보내기",
    parentTexting: "부모님께 이메일 보내는 중",
    wait: (email: string) => `사는 나라에서 Ruken이 열리면 ${email} 주소로 이메일을 한 번 보내 드려요.`,
  },
  /** The same, for a code that was emailed. */
  code: {
    label: "이메일로 받은 인증번호",
    wrong: "인증번호가 맞지 않아요. 이메일을 확인하고 다시 시도해 주세요.",
    resent: "새 인증번호를 보냈어요. 가장 최근 이메일에 있는 번호를 입력해 주세요.",
    changeNumber: "이메일 바꾸기",
  },
  settings: {
    why: "다른 사람이 이메일을 추가하지 못하게 하려는 거예요.",
    whyNow: "이제부터 Ruken은 이메일로 로그인해요. 비밀번호를 입력한 다음 이메일을 추가하세요.",
    whyChange: "다른 사람이 내 이메일을 바꾸지 못하게 하려는 거예요.",
    none: "이메일을 추가하면 그 이메일로 로그인할 수 있어요.",
    now: (email: string) => `지금 쓰는 이메일: ${email}. 새 이메일을 입력해 주세요.`,
    field: "내 이메일",
    check: "내 이메일이 맞는지 인증번호를 보내 확인해요.",
    used: "이미 다른 사람이 Ruken에서 쓰는 이메일이에요. 다른 이메일을 입력해 주세요.",
    added: "이메일을 추가했어요",
    changed: "이메일을 바꿨어요",
    changedLine: (email: string) => `이제부터 ${email} 주소로 로그인해 주세요. 이전 이메일로도 바뀌었다고 알렸어요.`,
    forgot: (email: string) => `${email} 주소로 인증번호를 보내 드려요. 그다음 새 비밀번호를 정하면 돼요.`,
    sent: (email: string) => `${email} 주소로 6자리 인증번호를 보냈어요. 안 왔나요? 스팸함을 확인해 주세요.`,
    noPhone: "전화번호를 추가하면 전화번호나 이메일로 로그인할 수 있어요.",
    whyNoPhone: "다른 사람이 전화번호를 추가하지 못하게 하려는 거예요.",
    addedPhone: "전화번호를 추가했어요",
    addedLine: {
      phone: (email: string) => `이제 ${email} 주소로 로그인할 수 있어요.`,
      email: (phone: string) => `이제 이메일이나 ${phone} 번호로 로그인할 수 있어요.`,
    },
  },
} satisfies EmailWords;
