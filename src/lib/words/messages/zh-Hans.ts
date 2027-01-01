import type { MessageWords } from "./shape.ts";

// Every text and email Ruken words itself, but the maker news (notices).
// A text starts "Ruken: " with a plain colon and a space, which the code takes off for an email. A link keeps a space
// on each side, so that phones don't take the Chinese after it as part of the address.
export const words = {
  locale: "zh-Hans",
  letIn: {
    subject: "你可以加入Ruken了",
    button: "登录",
    body: (site: string) => `Ruken: 你可以加入了。登录后就能开始玩: ${site}/sign-in`,
  },
  onList: {
    subject: "你已在Ruken候补名单上",
    button: "观看片段",
    body: (site: string) =>
      `你已在候补名单上。我们会分批开放，轮到你时会给你发邮件。等待期间，你可以观看所有片段： ${site}/feed`,
  },
  already: {
    subject: "你已经有Ruken账号了",
    button: "登录",
    body: (site: string) => `Ruken: 你已经有Ruken账号了。请登录或重设密码： ${site}/sign-in`,
  },
  passwordChanged: {
    subject: "你的Ruken密码已更改",
    button: "设置新密码",
    body: (site: string) =>
      `Ruken: 你的密码已更改，我们已让你在所有设备上退出登录。不是你本人操作？请设置新密码： ${site}/forgot-password`,
  },
  deleting: {
    subject: "你的Ruken账号将被删除",
    button: "保留我的账号",
    body: (site: string) =>
      `Ruken: 你的账号将在14天后删除。想保留账号，或不是你本人操作？请在此之前登录： ${site}/sign-in`,
  },
  newSignIn: {
    subject: "你的Ruken有新的登录",
    button: "设置新密码",
    device: { phone: "手机", tablet: "平板", computer: "电脑" },
    body: (site: string, where: string) =>
      `Ruken: 你的账号有新的登录（${where}）。不是你本人？请设置新密码： ${site}/forgot-password`,
  },
  signInPaused: {
    subject: "Ruken登录已暂停",
    button: "设置新密码",
    body: (site: string) =>
      `Ruken: 输错密码的次数太多，登录已暂停一小时。不是你本人操作？请设置新密码： ${site}/forgot-password`,
  },
  phoneChanged: {
    subject: "你的Ruken手机号码已更改",
    body: (site: string) => `你的Ruken手机号码已更改。如果不是你本人操作，请访问 ${site} 寻求帮助。`,
  },
  emailChanged: {
    subject: "你的Ruken邮箱已更改",
    body: (site: string) => `你的Ruken邮箱已更改。如果不是你本人操作，请访问 ${site} 寻求帮助。`,
  },
  /** `name` is the teen's first name as they typed it. */
  parent: {
    button: "回答",
    subject: (name: string) => `${name}在Ruken上征求你的同意`,
    body: (name: string, link: string) =>
      `你的孩子${name}希望Ruken的推荐能了解自己喜欢什么。请选择同意或不同意： ${link}`,
  },
  /** The code by email. By text it is in Twilio's own words. */
  code: {
    subject: "你的Ruken验证码",
    body: (code: string) =>
      `你的Ruken验证码是${code}。它用来确认是你本人，10分钟内有效。不要把它告诉任何人。如果你没有要求验证码，什么都不用做。`,
  },
  /** The notices someone asks for under "Texts we send" (site.html#texts). STOP is what Twilio listens for, in every language. */
  texts: {
    playtest: (game: string, link: string) => `Ruken: 你可以参加《${game}》的测试了。 ${link} 回复STOP即可停止接收。`,
    extra: (maker: string, extra: string, game: string, link: string) =>
      `Ruken: ${maker}在《${game}》里添加了${extra}。 ${link} 回复STOP即可停止接收。`,
    wishlist: (game: string, link: string) => `Ruken: 你愿望单里的《${game}》上线了。 ${link} 回复STOP即可停止接收。`,
    answer: (link: string) => `Ruken: Ruken的工作人员回复了你。 ${link} 回复STOP即可停止接收。`,
  },
} satisfies MessageWords;
