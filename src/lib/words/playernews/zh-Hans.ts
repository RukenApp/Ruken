import type { PlayerNewsWords } from "./shape.ts";

export const words = {
  locale: "zh-Hans",
  title: "我们发送的邮件",
  line: (email: string) => `选择我们给${email}发哪些邮件。账号相关的邮件始终会发送。`,
  kinds: {
    playtest: { title: "测试", line: "你可以参加测试时" },
    wishlist: { title: "你的愿望单", line: "愿望单里的游戏上线时" },
    follow: { title: "你关注的制作者", line: "有人发布新游戏时" },
  },
  failed: "没有保存成功。请检查Wi‑Fi或移动数据，然后重试。",
  count: (on: number) => (on === 0 ? "已关闭" : `已开启${on}项`),
  stop: {
    title: "不再接收这类邮件？",
    player: "我们不会再给你发关于游戏和你关注的制作者的消息邮件。",
    maker: "我们不会再给你发关于你的游戏和工作室的邮件。",
    still: "验证码和关于你账号的通知仍会发送。",
    press: "不再接收这类邮件",
    done: "已停止",
    line: "我们不会再给你发这类邮件。",
    back: "重新开启部分邮件",
  },
  mail: {
    subject: "你在Ruken上的游戏有新消息",
    playtest: (game: string) => `你可以参加《${game}》的测试了`,
    wishlist: (game: string) => `你愿望单里的《${game}》上线了`,
    follow: (game: string) => `你关注的制作者发布了新游戏《${game}》`,
    hello: "以下是最新消息。",
    change: "选择我们给你发哪些邮件：",
    open: (game: string) => `打开《${game}》`,
    pick: "选择我们给你发哪些邮件",
    stop: "不再接收这类邮件",
  },
} satisfies PlayerNewsWords;
