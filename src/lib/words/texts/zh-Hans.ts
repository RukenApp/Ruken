import type { TextWordsShape } from "./shape.ts";

export const words = {
  locale: "zh-Hans",
  title: "我们发送的短信",
  line: "选择我们给你发哪些短信。登录验证码始终会发送。",
  kinds: {
    playtest: { title: "测试邀请", line: "制作者让你参加时" },
    answer: { title: "Ruken的回复", line: "Ruken的工作人员回复你时" },
    extra: { title: "新的附加内容", line: "来自你拥有的游戏" },
    wishlist: { title: "愿望单里的游戏上线", line: "" },
  },
  stopped: {
    title: "你发送了STOP，所以这些已关闭",
    line: "向同一号码发送START，然后开启你想要的短信。",
    account: "在那之前，我们也无法就你的账号给你发短信，例如你的密码更改时。登录验证码仍会发送。",
  },
  fine: "每条短信最多一个链接，而且一定是ruken.io。用STOP回复任意一条短信，即可停止全部短信。可能会产生短信费和流量费。",
  failed: "没有保存成功。请检查Wi‑Fi或移动数据，然后重试。",
  count: (on: number) => (on === 0 ? "已关闭" : `已开启${on}项`),
} satisfies TextWordsShape;
