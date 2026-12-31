import type { EmailWords } from "./shape.ts";

/** What signing in with an email adds to the words for a phone. */
export const words = {
  wrong: "邮箱好像不对。请检查后重试。",
  way: "手机或邮箱",
  ways: { phone: "手机", email: "邮箱" },
  live: "你住在哪里",
  changeCountry: "更改国家或地区",
  noTexts: (country: string) => `我们还不能向${country}发送短信。`,
  emailOnly: "只能用邮箱",
  texts: "在中国经常收不到短信。",
  useEmail: "使用邮箱",
  /** The getting-in cards for someone who picked Email. What isn't here reads the same. */
  gettingIn: {
    title: { code: "输入邮件里的验证码", parentsent: "我们已给你的家长发邮件" },
    phoneHint: "你的邮箱",
    text: "发送验证码",
    texting: "正在发送邮件",
    hint: (age: number) => `我们会把验证码发到你的邮箱。你需要年满${age}岁。`,
    sent: (email: string) => `我们已向${email}发送了6位数字。没收到？看看垃圾邮件。`,
    sentIf: (email: string) =>
      `如果有Ruken账号使用${email}，我们已向该邮箱发送了6位数字。没收到？看看垃圾邮件，或换一个邮箱试试。`,
    resentIf: "如果有账号使用这个邮箱，我们已发送新的验证码。请使用最新的邮件。",
    taken: "这个邮箱已经有账号了。",
    nophone: "还没有账号使用这个邮箱。请检查邮箱，或注册账号。",
    locked: "输错次数太多。为了保护你的账号，我们会把验证码发到你的邮箱，然后你可以设置新密码。",
    guessed: "请检查你住在哪里。如果不对，请改过来。",
    parentPhone: "你家长的邮箱",
    own: "这是你自己的邮箱。请输入你家长的邮箱。",
    parentFailed: "我们无法向这个地址发送邮件。请检查后重试。",
    parent: "给家长发邮件",
    parentTexting: "正在给家长发邮件",
    wait: (email: string) => `Ruken在你所在的国家或地区开放时，我们会向${email}发送一封邮件。`,
  },
  /** The same, for a code that was emailed. */
  code: {
    label: "邮件里的验证码",
    wrong: "验证码不对。请查看邮件后重试。",
    resent: "我们发送了新的验证码。请使用最新的邮件。",
    changeNumber: "更换邮箱",
  },
  settings: {
    why: "这样别人就无法添加邮箱。",
    whyChange: "这样别人就无法更改你的邮箱。",
    none: "添加邮箱后，你可以用手机或邮箱登录。",
    now: (email: string) => `你现在的邮箱是${email}。请输入新邮箱。`,
    field: "你的邮箱",
    check: "我们会发送邮件验证码，确认邮箱是你的。",
    used: "这个邮箱已经有人在Ruken上使用了。请换一个邮箱。",
    added: "邮箱已添加",
    changed: "邮箱已更改",
    changedLine: (email: string) => `从现在起，请用${email}登录。我们也给你的旧邮箱发了邮件，告知邮箱已更改。`,
    forgot: (email: string) => `我们会把验证码发到${email}。然后你可以设置新密码。`,
    sent: (email: string) => `我们已向${email}发送了6位数字。没收到？看看垃圾邮件。`,
    noPhone: "添加手机号码后，你可以用手机或邮箱登录。",
    whyNoPhone: "这样别人就无法添加手机号码。",
    addedPhone: "手机号码已添加",
    addedLine: {
      phone: (email: string) => `你现在可以用手机号码或${email}登录。`,
      email: (phone: string) => `你现在可以用邮箱或${phone}登录。`,
    },
  },
} satisfies EmailWords;
