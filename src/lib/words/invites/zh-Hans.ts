import type { InviteWords } from "./shape.ts";

export const words: InviteWords = {
  beta: "内测",
  only: "Ruken目前仅限受邀加入。", sent: "收到邀请了？请打开发给你的链接。",
  join: "加入候补名单", make: "第一次来？加入候补名单",
  signUp: {
    invited: "你受邀加入Ruken", line: "注册后，等你可以加入时我们会告诉你。",
    old: "这个邀请已经不能用了。注册即可加入候补名单，等你可以加入时我们会告诉你。",
    nophone: { phone: "还没有账号使用这个号码。请检查号码，或加入候补名单。", email: "还没有账号使用这个邮箱。请检查邮箱，或加入候补名单。" },
  },
  waiting: {
    title: "你已在候补名单上", thanks: (name: string) => `谢谢你，${name}。`, few: "我们每次只开放给几个人。",
    phone: "你可以随时回来登录，看看是否已经可以加入。", email: "等你可以加入时，我们会给你发邮件。",
    still: "你仍然可以看所有片段。", now: "收到邀请了？打开发给你的链接，就能马上加入。",
  },
  home: {
    title: "目前仅限受邀加入", line: "我们先和一小群人一起试用Ruken。",
    terms: "登录后即可玩。Ruken目前仅限受邀加入，正式上线前免费。",
    cost: { when: "现在，内测期间", line: "加入后就能玩所有游戏。" },
  },
};
